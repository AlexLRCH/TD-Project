// Tout ce qui concerne le casque : session, manettes, saisie de la carte, placement des panneaux.
import * as THREE from 'three';
import { TOWER_SCALE } from './config.js';
import { RIVAL } from './world.js';

const BOARD_SCALE = 6.2, TABLE_SCALE = 7.6;    // unités de jeu par mètre : la carte fait environ 2,6 m de large, 2,1 m sur une table
const MIN_S = 2.2, MAX_S = 30, TILT = .42, MAX_TILT = 1.15;   // inclinaison de la carte vers le joueur, en radians
const v = () => new THREE.Vector3(), A = v(), B = v(), W1 = v(), W2 = v(), T = v(), UP = new THREE.Vector3(0, 1, 0), Q1 = new THREE.Quaternion(), LOOK = new THREE.Matrix4();

function wand(main) {
  const g = new THREE.Group(), m = (geo, color, e = 0) => new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: e, flatShading: true }));
  const rod = m(new THREE.CylinderGeometry(.011, .015, .13, 7), main ? 0x6a4128 : 0x4b5064); rod.rotation.x = Math.PI / 2; rod.position.z = .05; g.add(rod);
  const ring = m(new THREE.TorusGeometry(.017, .005, 5, 10), 0xf0b93a); ring.position.z = -.012; g.add(ring);
  const gem = m(new THREE.OctahedronGeometry(.016), main ? 0x5fd8ff : 0xff8a4a, .7); gem.scale.z = 1.6; gem.position.z = -.035; g.add(gem); g.scale.setScalar(.8); return g;
}

export class XR {
  constructor(app) {
    const { renderer, rig } = app; Object.assign(this, { app, renderer, rig, session: null, wantCenter: false, head: v(), headPhys: v(), headYaw: 0, grab: null, yaw: 0, tilt: 0, tiltDir: 0 });
    this.hands = [0, 1].map(i => {
      const c = renderer.xr.getController(i), h = { c, src: null, side: null, prev: [], stickX: 0, squeeze: false, rayHit: null }; rig.add(c);
      const line = new THREE.Mesh(new THREE.CylinderGeometry(.0012, .0026, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, -.5), new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: .75 })); line.renderOrder = 15; c.add(line);
      h.line = line; h.wands = [wand(true), wand(false)]; c.add(...h.wands);
      c.addEventListener('connected', e => { h.src = e.data; h.side = e.data.handedness; h.prev = []; });
      c.addEventListener('disconnected', () => { app.paint = null; h.src = null; h.side = null; h.squeeze = false; });
      c.addEventListener('selectstart', () => { if (h === this.pointer()) app.trigger(h); else app.offTrigger(h); });
      c.addEventListener('selectend', () => { app.paint = null; });
      c.addEventListener('squeezestart', () => { h.squeeze = true; this.startGrab(); }); c.addEventListener('squeezeend', () => { h.squeeze = false; this.startGrab(); });
      return h;
    });
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(.0065, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true })); this.dot.renderOrder = 30; this.dot.visible = false; rig.add(this.dot);
    renderer.xr.addEventListener('sessionstart', () => { this.wantCenter = true; this.panelsPlaced = false; app.onXR(true); });
    renderer.xr.addEventListener('sessionend', () => { this.session = null; this.grab = null; this.dot.visible = false; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.scale.setScalar(1); app.onXR(false); });
  }
  async enter(mode) {
    const s = await navigator.xr.requestSession(mode, { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'layers'] });
    this.session = s; this.passthrough = mode === 'immersive-ar'; s.addEventListener('visibilitychange', () => { if (s.visibilityState !== 'visible') this.app.autoPause(); });
    this.renderer.xr.setFoveation(.4); await this.renderer.xr.setSession(s);
  }
  exit() { this.session?.end(); }
  pointer() { const want = this.app.opts.hand; return this.hands.find(h => h.src && h.side === want) || this.hands.find(h => h.src && h.side === 'none') || this.hands.find(h => h.src) || null; }
  other() { const p = this.pointer(); return this.hands.find(h => h.src && h !== p) || null; }
  pulse(h, k, ms) { try { h?.src?.gamepad?.hapticActuators?.[0]?.pulse(k, ms); } catch { /* pas de vibration */ } }
  ray(h, out) { out.origin.setFromMatrixPosition(h.c.matrixWorld); out.direction.set(0, 0, -1).transformDirection(h.c.matrixWorld); return out; }

  // ---- Déplacer la carte : en réalité c'est le joueur « géant » (rig) qui bouge ----
  recenter() {
    const f = A.set(-Math.sin(this.headYaw), 0, -Math.cos(this.headYaw)), p = this.headPhys, flat = this.passthrough, c = B.copy(p).addScaledVector(f, flat ? 1 : 1.02); c.y = Math.max(.4, p.y - (flat ? .7 : .6)); const spy = this.app.ui.spy; this.homeScale = (flat ? TABLE_SCALE : BOARD_SCALE) * (spy ? RIVAL.scale : 1);      // `spy` : on se place devant l'arène adverse, à la même taille que la nôtre
    // En réalité mixte la carte reste à plat, comme posée sur une table.
    this.tiltDir = this.headYaw; this.yaw = this.headYaw - (spy ? RIVAL.yaw : 0); this.tilt = (flat ? 0 : TILT) - (spy ? RIVAL.tilt : 0); this.orient(); this.rig.scale.setScalar(this.homeScale); this.setPivot(c, spy ? W1.set(...RIVAL.at) : W1.set(0, 0, 0)); this.panelsPlaced = false;
  }
  // Oriente la carte : rotation sur elle-même (yaw), puis inclinaison vers le joueur (tilt). Le rig en est l'inverse.
  orient() {
    this.rig.quaternion.setFromAxisAngle(T.set(Math.cos(this.tiltDir), 0, -Math.sin(this.tiltDir)), this.tilt).multiply(Q1.setFromAxisAngle(UP, this.yaw)).invert();
  }
  around(f) { const w = W1.set(0, 0, 0), p = this.rig.worldToLocal(W2.copy(w)).clone(); f(); this.orient(); this.setPivot(p, w); }
  // Place le rig pour que le point physique p tombe sur le point w du monde.
  setPivot(p, w) { this.rig.position.copy(w).sub(T.copy(p).applyQuaternion(this.rig.quaternion).multiplyScalar(this.rig.scale.x)); this.rig.updateMatrixWorld(true); }
  toWorld(p, out) { return out.copy(p).applyQuaternion(this.rig.quaternion).multiplyScalar(this.rig.scale.x).add(this.rig.position); }
  zoom(k, w) { const p = this.rig.worldToLocal(W2.copy(w)).clone(); this.rig.scale.setScalar(THREE.MathUtils.clamp(this.rig.scale.x * k, MIN_S, MAX_S)); this.setPivot(p, w); }
  turn(a) { this.around(() => { this.yaw += a; }); }
  lean(a) { this.around(() => { this.tilt = THREE.MathUtils.clamp(this.tilt + a, 0, MAX_TILT); }); }
  startGrab() {
    const on = this.hands.filter(h => h.squeeze); if (!on.length) { this.grab = null; return; }
    this.grab = { hs: on, w: on.map(h => this.toWorld(h.c.position, v())) };
  }
  doGrab() {
    const g = this.grab; if (!g) return;
    if (g.hs.length === 1) { this.setPivot(g.hs[0].c.position, g.w[0]); return; }
    const a = g.hs[0].c.position, b = g.hs[1].c.position, d = a.distanceTo(b); if (d < .03) return;
    const dw = A.copy(g.w[1]).sub(g.w[0]), dp = B.copy(b).sub(a).applyQuaternion(this.rig.quaternion);
    this.rig.scale.setScalar(THREE.MathUtils.clamp(dw.length() / d, MIN_S, MAX_S));
    if (Math.hypot(dp.x, dp.z) > .04) { this.yaw -= Math.atan2(dw.x, dw.z) - Math.atan2(dp.x, dp.z); this.orient(); }
    this.setPivot(v().copy(a).add(b).multiplyScalar(.5), v().copy(g.w[0]).add(g.w[1]).multiplyScalar(.5));
  }

  // ---- Chaque image ----
  update(frame, dt) {
    const { app, rig } = this, pose = frame?.getViewerPose(this.renderer.xr.getReferenceSpace());
    if (pose) {
      const { position: p, orientation: o } = pose.transform; this.headPhys.set(p.x, p.y, p.z); const f = A.set(0, 0, -1).applyQuaternion(new THREE.Quaternion(o.x, o.y, o.z, o.w));
      if (Math.hypot(f.x, f.z) > .15) this.headYaw = Math.atan2(-f.x, -f.z);
      if (this.wantCenter) { this.wantCenter = false; this.recenter(); }
    }
    this.doGrab(); this.buttons(dt); rig.updateMatrixWorld(true); this.toWorld(this.headPhys, this.head); this.placePanels();

    const p = this.pointer(), hit = p ? app.pointRay(this.ray(p, app.rayObj)) : app.pointRay(null);
    for (const h of this.hands) {
      const main = h === p, isHand = !!h.src?.hand; h.line.visible = main; h.wands[0].visible = main && !isHand; h.wands[1].visible = !main && !!h.src && !isHand;
      if (main) h.line.scale.z = hit ? Math.max(.02, hit.t / rig.scale.x) : 1.2;
    }
    this.dot.visible = !!hit; if (hit) this.dot.position.copy(rig.worldToLocal(hit.point));
    if (hit?.changed) this.pulse(p, .18, 12);
  }
  buttons(dt) {
    const p = this.pointer(), { app } = this;
    for (const h of this.hands) {
      const gp = h.src?.gamepad; if (!gp || h.src.hand) continue; const main = h === p, down = i => { const on = !!gp.buttons[i]?.pressed, was = h.prev[i]; h.prev[i] = on; return on && was === false; };
      const a = down(4), b = down(5), s = down(3), x = gp.axes[2] || 0, y = gp.axes[3] || 0, ax = Math.abs(x) > .2 && Math.abs(x) > Math.abs(y) ? x : 0, ay = Math.abs(y) > .2 && Math.abs(y) > Math.abs(x) ? y : 0;
      if (main) {
        if (a) app.act('quickUpgrade'); if (b) app.act('cancel');
        if (Math.abs(x) > .65 && !h.stickX) { h.stickX = 1; app.cycle(Math.sign(x)); this.pulse(h, .3, 20); } else if (Math.abs(x) < .3) h.stickX = 0;
        if (ay && !this.grab) this.zoom(Math.exp(ay * dt * 1.3), app.zoomPoint());
      } else {
        if (a) app.act('wave'); if (b) app.act('speed'); if (s) this.recenter();
        if (!this.grab) { if (ax) this.turn(ax * dt * 1.4); if (ay) this.lean(-ay * dt * .8); }
      }
    }
  }
  // Point physique devant le joueur : dist mètres devant, dy par rapport aux yeux.
  front(dist, dy, side = 0) { const s = Math.sin(this.headYaw), c = Math.cos(this.headYaw); return v().set(this.headPhys.x - s * dist + c * side, this.headPhys.y + dy, this.headPhys.z - c * dist - s * side); }
  face(m) { m.quaternion.setFromRotationMatrix(LOOK.lookAt(this.headPhys, m.position, UP)); }
  placePanels() {
    const { menu, tower, palette, toast } = this.app.panels, { ui, game } = this.app, o = this.other();
    menu.mesh.visible = !!ui.menu; if (ui.menu && !this.panelsPlaced) { this.panelsPlaced = true; menu.mesh.position.copy(this.front(1.08, -.1)); this.rig.updateMatrixWorld(true); this.face(menu.mesh); } if (!ui.menu) this.panelsPlaced = false;
    palette.mesh.visible = !ui.menu;
    if (o) { if (palette.mesh.parent !== o.c) o.c.add(palette.mesh); palette.mesh.position.set(o.side === 'left' ? -.03 : .03, .055, -.02); palette.mesh.rotation.set(-.85, 0, 0); this.palFixed = false; }
    else { if (palette.mesh.parent !== this.rig) this.rig.add(palette.mesh); if (!this.palFixed) { this.palFixed = true; palette.mesh.position.copy(this.front(.6, -.32, this.app.opts.hand === 'right' ? -.36 : .36)); this.rig.updateMatrixWorld(true); this.face(palette.mesh); } }
    const t = ui.selected; tower.mesh.visible = !!t && !ui.menu;
    if (t && !ui.menu) { const h = t.y + t.def.h[t.level - 1] * TOWER_SCALE + .3, q = this.rig.worldToLocal(A.set(t.x, h, t.z)); const k = THREE.MathUtils.clamp(q.distanceTo(this.headPhys) / .72, .8, 2.4); q.y += .115 * k; tower.mesh.scale.setScalar(k); tower.mesh.position.copy(q); this.face(tower.mesh); }
    toast.mesh.visible = !!ui.toast && !ui.menu;
    if (toast.mesh.visible && ui.toast !== this.lastToast) { this.lastToast = ui.toast; toast.mesh.position.copy(this.front(1.25, .02)); this.rig.updateMatrixWorld(true); this.face(toast.mesh); }
    for (const p of [menu, tower, toast]) if (p.mesh.parent !== this.rig) this.rig.add(p.mesh);
  }
}
