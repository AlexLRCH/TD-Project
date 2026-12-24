// Affichage des tours, monstres et effets. Tout passe par des lots d'instances : très peu d'appels de dessin, important sur Quest.
import * as THREE from 'three';
import { MAPS, TOWERS, TOWER_IDS, ENEMIES, maxLevel, FLOOR, TOWER_SCALE as TS, COLS, ROWS, TOP, cellKey } from './config.js';
import { PATH, LAND, EMERGE } from './game.js';
import { GOAL_Z } from './maze.js';
import { towerGeometry, enemyGeometry, propGeometries, headSpin } from './models.js';

export function makeMaterial(opts = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...opts });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float glow; attribute float limb; varying float vGlow; varying vec2 vFx;
      #ifdef USE_INSTANCING
        attribute vec3 iData;
      #endif`).replace('#include <begin_vertex>', `vec3 transformed = position; vGlow = glow; vFx = vec2(0.);
      #ifdef USE_INSTANCING
        vFx = iData.yz; float al = abs(limb);
        if (al > 1.5) transformed.y += sin(iData.x) * abs(position.x) * .75;
        else if (al > .01) { float sw = sin(iData.x) * sign(limb) * .8; transformed.z += sw * (al - position.y); transformed.y += abs(sw) * .04; }
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec2 vFx;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.25,.62,1.), vFx.y * .38);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vGlow + vec3(vFx.x);');
  };
  return m;
}

// Taches au sol : la transparence vient de iData.x.
function decalMaterial(Type = THREE.MeshLambertMaterial) {
  const m = new Type({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 iData; varying float vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = iData.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vA;');
  };
  return m;
}
// Hauteur du sol : fond de la tranchée sur le chemin, herbe ailleurs.
let low = LAND.classique.low, maze = false;
const groundAt = (x, z) => { const c = Math.floor(x + COLS / 2), r = Math.floor(z + ROWS / 2); return c >= 0 && r >= TOP && c < COLS && r < ROWS && low.has(cellKey(c, r)) ? FLOOR + .03 : .04; };

// Lot d'instances « immédiat » : begin(), draw() autant de fois que voulu, end().
class Batch {
  constructor(parent, shadows) { this.parent = parent; this.shadows = shadows; this.sets = new Map(); }
  define(key, geo, mat, { shadow = true, receive = shadow, order = 0 } = {}) { this.sets.set(key, { geo, mat, shadow, receive, order, n: 0, cap: 0, mesh: null }); this.grow(key, 24); }
  grow(key, cap) {
    const s = this.sets.get(key), old = s.mesh, geo = new THREE.BufferGeometry();
    for (const k in s.geo.attributes) geo.setAttribute(k, s.geo.attributes[k]);
    if (s.geo.index) geo.setIndex(s.geo.index);
    geo.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.InstancedMesh(geo, s.mat, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.castShadow = s.shadow && this.shadows; m.receiveShadow = s.receive && this.shadows; m.renderOrder = s.order; m.count = 0; m.visible = false;
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.instanceColor.array.set(old.instanceColor.array); geo.attributes.iData.array.set(old.geometry.attributes.iData.array); this.parent.remove(old); old.dispose(); }
    this.parent.add(m); s.mesh = m; s.cap = cap;
  }
  begin() { for (const s of this.sets.values()) s.n = 0; }
  draw(key, matrix, phase = 0, flash = 0, frost = 0, color = null) {
    const s = this.sets.get(key); if (s.n >= s.cap) this.grow(key, s.cap * 2);
    const i = s.n++; matrix.toArray(s.mesh.instanceMatrix.array, i * 16);
    const d = s.mesh.geometry.attributes.iData.array; d[i * 3] = phase; d[i * 3 + 1] = flash; d[i * 3 + 2] = frost;
    const c = s.mesh.instanceColor.array; if (color) { c[i * 3] = color.r; c[i * 3 + 1] = color.g; c[i * 3 + 2] = color.b; } else c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 1;
  }
  end() {
    for (const s of this.sets.values()) {
      s.mesh.count = s.n; s.mesh.visible = s.n > 0; if (!s.n) continue;
      s.mesh.instanceMatrix.needsUpdate = s.mesh.instanceColor.needsUpdate = s.mesh.geometry.attributes.iData.needsUpdate = true;
    }
  }
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), F = new THREE.Vector3(0, 0, 1);
const place = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
const col = h => new THREE.Color(h);
const PAL = { gold: col(0xffc63a), fire: col(0xff7a26), smoke: col(0x8a8590), ice: col(0x9fe6ff), violet: col(0xc07aff), bolt: col(0xa8f4ff), green: col(0x6affa0), dust: col(0xd8b98a), red: col(0xff4a3a), white: col(0xffffff), stone: col(0xaaa6a8) };

export class Renderer3D {
  // `twin` : un autre rendu dont on reprend les modèles, pour l'arène adverse (sans ombres).
  constructor(parent, twin) {
    const mat = twin?.mat || makeMaterial(), ghost = makeMaterial({ transparent: true, opacity: .55, depthWrite: false });
    this.mat = mat; const b = this.b = new Batch(parent, !twin);
    this.geo = {}; this.foes = twin?.foes || Object.fromEntries(Object.keys(ENEMIES).map(e => [e, enemyGeometry(e)])); this.props = twin?.props || propGeometries();
    for (const t of TOWER_IDS) for (let l = 1; l <= maxLevel(TOWERS[t]); l++) {
      const g = this.geo[t + l] = twin?.geo[t + l] || towerGeometry(t, l);
      b.define(t + l, g.base, mat); if (g.head) b.define(t + l + 'h', g.head, mat);
      if (l === 1) { b.define(t + 'g', g.base, ghost, { shadow: false, order: 3 }); if (g.head) b.define(t + 'gh', g.head, ghost, { shadow: false, order: 3 }); }
    }
    for (const e in ENEMIES) b.define(e, this.foes[e], mat);
    const pr = this.props; for (const k in pr) if (k === 'step') b.define(k, pr[k], decalMaterial(THREE.MeshBasicMaterial), { shadow: false, order: 1 }); else if (k === 'splat') b.define(k, pr[k], decalMaterial(), { shadow: false, receive: true, order: 1 }); else b.define(k, pr[k], mat, { shadow: ['ball', 'bones', 'rubble'].includes(k) });
    const bar = new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0);
    b.define('barB', bar, new THREE.MeshBasicMaterial({ color: 0x1c1418 }), { shadow: false, order: 4 });
    b.define('barF', bar, new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { shadow: false, order: 5 });
    b.define('cell', new THREE.PlaneGeometry(.86, .86).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .16, depthWrite: false }), { shadow: false, order: 1 });

    const frame = new THREE.Shape([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(p => new THREE.Vector2(...p)));
    frame.holes.push(new THREE.Path([[-.41, -.41], [-.41, .41], [.41, .41], [.41, -.41]].map(p => new THREE.Vector2(...p))));
    const flat = (g, o, ord) => { const m = new THREE.Mesh(g.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = ord; m.visible = false; parent.add(m); return m; };
    this.cursor = flat(new THREE.ShapeGeometry(frame), .95, 3);
    this.ring = flat(new THREE.RingGeometry(.972, 1, 72), .95, 2); this.disc = flat(new THREE.CircleGeometry(1, 72), .13, 2);
    this.parts = []; this.beams = []; this.t = 0; this.corpses = []; this.marks = []; this.simT = 0;
  }

  // ---- Effets ----
  part(kind, x, y, z, vx, vy, vz, life, size, color, g = 6) { if (this.parts.length < 420) this.parts.push({ kind, x, y, z, vx, vy, vz, life, max: life, size, color, g, r: Math.random() * 6 }); }
  burst(kind, n, x, y, z, speed, life, size, color, g) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(), v = speed * (.4 + Math.random() * .6); this.part(kind, x, y, z, Math.sin(a) * v * (1 - u * .5), v * (.3 + u), Math.cos(a) * v * (1 - u * .5), life * (.6 + Math.random() * .4), size * (.6 + Math.random() * .8), color, g); }
  }
  beam(a, b, w, life, color) { this.beams.push({ a, b, w, life, max: life, color }); }
  // Mort d'un monstre : le corps tombe, puis s'efface en laissant une tache et des restes.
  die(e) {
    const boss = e.def.boss, g = groundAt(e.x, e.z), s = e.def.size, yaw = Math.atan2(e.tx, e.tz);
    this.corpses.push({ type: e.type, x: e.x, y: e.y, z: e.z, g, s: s * ES, yaw, t0: this.simT, side: e.type === 'loup' || !!e.def.fly, spin: Math.random() < .5 ? 1 : -1 });
    this.marks.push({ x: e.x, z: e.z, g: g + .008 + Math.random() * .012, s: s * (boss ? 1.9 : 1.05 + Math.random() * .35), yaw: Math.random() * 6.28, t0: this.simT + (e.def.fly ? .4 : .08), color: BLOOD[e.type], rest: e.type === 'golem' ? 'rubble' : 'bones', rs: s * (boss ? 1.7 : 1.15) });
    if (this.corpses.length > 60) this.corpses.shift(); if (this.marks.length > 160) this.marks.shift();
  }
  remains() {
    const b = this.b, T = this.simT; let n = 0;
    for (const c of this.corpses) {
      const t = T - c.t0; if (t > LIE + 1) continue; this.corpses[n++] = c;
      const f = Math.min(1, t / .38), k = f * f, y = c.y > c.g ? Math.max(c.g, c.y - 6.5 * t * t) : c.g, sink = Math.max(0, t - LIE), a = k * Math.PI / 2;
      b.draw(c.type, place(c.x, y + k * .13 * c.s - sink * .5 * c.s, c.z, c.yaw, c.s, c.s, c.s, c.side ? 0 : -a, c.side ? a * c.spin * .92 : 0), 0, 0, 0, DEAD);
    }
    this.corpses.length = n; n = 0;
    for (const m of this.marks) {
      const t = T - m.t0; if (t > STAY) continue; this.marks[n++] = m; if (t < 0) continue; const grow = Math.min(1, .35 + t * 1.6), fade = Math.min(1, (STAY - t) / 6), rest = Math.min(1, Math.max(0, t - LIE + .2) * 1.5) * fade;
      b.draw('splat', place(m.x, m.g, m.z, m.yaw, m.s * grow, 1, m.s * grow), .88 * fade, 0, 0, m.color); if (rest > 0) b.draw(m.rest, place(m.x, m.g, m.z, m.yaw, m.rs * rest));
    }
    this.marks.length = n;
  }
  event(type, d) {
    const Y0 = d.def && !d.def.speed ? d.y : 0;      // pied de la tour concernée
    if (type === 'reset') { this.corpses.length = this.marks.length = this.parts.length = this.beams.length = 0; return; }
    if (type === 'build' || type === 'upgrade') { this.burst('puff', 9, d.x, Y0 + .1, d.z, 1.6, .55, .9, PAL.dust, 1); if (type === 'upgrade') this.burst('spark', 16, d.x, Y0 + .5, d.z, 2.2, .8, 1.2, PAL.gold, 3); }
    else if (type === 'sell') { this.burst('puff', 8, d.x, Y0 + .3, d.z, 1.5, .5, 1, PAL.dust, 1); this.burst('spark', 10, d.x, Y0 + .3, d.z, 2, .7, 1.1, PAL.gold, 6); }
    else if (type === 'boom') { const y = FLOOR + .12; this.burst('spark', 10, d.x, y, d.z, 2.6 * d.r, .35, 1.7, PAL.fire, 3); this.burst('puff', 6, d.x, y, d.z, 1.3 * d.r, .55, 1.3, PAL.smoke, -.5); this.burst('shard', 5, d.x, y, d.z, 2.6, .5, 1, PAL.dust); }
    else if (type === 'frost') this.burst('spark', 9, d.x, d.y, d.z, 1.7 * d.r + .6, .45, 1.2, PAL.ice, 2);
    else if (type === 'kill') {
      const boss = d.def.boss; this.die(d); this.burst('shard', boss ? 40 : 9, d.x, d.y + .3, d.z, boss ? 4 : 2.2, .7, boss ? 2 : 1.1, BLOOD[d.type]); this.burst('puff', boss ? 14 : 3, d.x, d.y + .25, d.z, boss ? 2 : .8, .5, boss ? 2 : 1.1, PAL.smoke, -.6);
      this.burst('spark', boss ? 30 : 4, d.x, d.y + .4, d.z, boss ? 4 : 2, .8, 1.2, PAL.gold, 7);
    } else if (type === 'income') this.burst('spark', 14, d.x, .5, d.z, 2.2, .9, 1.2, PAL.gold, 5);
    else if (type === 'interest' || type === 'pay') { const [x, z] = maze ? [0, GOAL_Z] : PATH[PATH.length - 1]; this.burst('spark', Math.min(26, 8 + d.gain), x, maze ? .2 : 1.1, z, 2.4, 1, 1.4, PAL.gold, 5); }
    else if (type === 'heal') this.burst('spark', 12, d.x, d.y + .6, d.z, 1.7, .6, 1, PAL.green, -.5);
    else if (type === 'leak') this.burst('spark', 26, d.x, d.y + .5, d.z, 3, .7, 1.8, PAL.red, 4);
    else if (type === 'spawn' || type === 'respawn') this.burst('spark', d.def.boss ? 30 : 5, d.x, d.y + .6, d.z, 1.8, .5, 1.1, PAL.violet, 0);
    else if (type === 'beam') { const e = d.e, b = [e.x, e.y + .3 * e.def.size, e.z]; this.beam([d.x, d.y, d.z], b, .035, .22, PAL.violet); this.beam([d.x, d.y, d.z], b, .014, .22, PAL.white); this.burst('spark', 7, ...b, 1.8, .35, 1.1, PAL.violet, 1); }
    else if (type === 'chain') for (let i = 1; i < d.pts.length; i++) {
      const a = d.pts[i - 1], b = d.pts[i]; let p = [a.x, a.y, a.z];
      for (let k = 1; k <= 4; k++) { const f = k / 4, j = k < 4 ? .16 : 0, q = [a.x + (b.x - a.x) * f + (Math.random() - .5) * j, a.y + (b.y - a.y) * f + (Math.random() - .5) * j, a.z + (b.z - a.z) * f + (Math.random() - .5) * j]; this.beam(p, q, .02, .16, PAL.bolt); p = q; }
      this.burst('spark', 3, b.x, b.y, b.z, 1.4, .25, 1, PAL.bolt, 1);
    }
  }

  setMap(id) { low = LAND[id].low; maze = !!MAPS[id].maze; }
  // Flèches qui défilent le long du trajet des monstres.
  trail(route, color, alpha) {
    const GAP = .62; let left = this.t * .55 % GAP;
    for (let i = 1; i < route.pts.length; i++) {
      const [x, z] = route.pts[i - 1], dx = route.pts[i][0] - x, dz = route.pts[i][1] - z, l = Math.hypot(dx, dz); if (l < 1e-6) continue; const yaw = Math.atan2(dx, dz);
      for (; left <= l; left += GAP) this.b.draw('step', place(x + dx * left / l, FLOOR + .045, z + dz * left / l, yaw), alpha, 0, 0, color);
      left -= l;
    }
  }

  // ---- Une image ----
  // view : { eye: Vector3, placing, hover: {c,r,x,z,ok}, selected, showCells }
  frame(game, dt, view) {
    const b = this.b, sim = game.paused || game.phase !== 'play' ? 0 : dt * game.speed; this.t += dt; this.simT += sim; b.begin(); this.remains();
    for (const t of game.towers.values()) {
      const age = Math.min(1, (game.time - t.born) / .35), pop = age < 1 ? 1 + Math.sin(age * Math.PI) * .22 - (1 - age) * .3 : 1, key = t.type + t.level;
      const y0 = t.y + .03; b.draw(key, place(t.x, y0, t.z, 0, TS, pop * TS, TS)); const d = t.def;
      if (d.building) { if (t.type === 'forge' && Math.random() < sim * 3) this.part('puff', t.x + .24 * TS, t.y + .85 * TS, t.z - .18 * TS, .1, .5, 0, 1.2, .7, PAL.smoke, -.2); continue; }
      const spin = headSpin(t.type), h = d.h[t.level - 1] * TS, k = t.recoil;
      if (spin) b.draw(key + 'h', place(t.x, y0 + h * pop + Math.sin(this.t * 2 + t.id) * .03, t.z, this.t * spin, TS * (1 + k * .25)), 0, k * .35);
      else b.draw(key + 'h', place(t.x - Math.sin(t.yaw) * k * .06, y0 + h * pop, t.z - Math.cos(t.yaw) * k * .06, t.yaw, TS));
      if (t.buff && Math.random() < sim * 1.2) this.part('spark', t.x + (Math.random() - .5) * .6, t.y + .2, t.z + (Math.random() - .5) * .6, 0, .8, 0, .7, .8, PAL.fire, 0);
    }
    for (const e of game.enemies) {
      const s = e.def.size * (e.def.boss && !e.def.fly && game.map.maze ? .78 : 1), frozen = game.time < e.slowUntil, up = maze ? Math.min(1, (game.time - e.born) / EMERGE) : 1, bob = (e.def.fly ? Math.sin(e.phase * .6) * .06 : Math.abs(Math.sin(e.phase)) * .035) - (1 - up) * (1.1 + (e.def.fly || 0));      // dans le labyrinthe, il monte du portail
      b.draw(e.type, place(e.x, e.y + bob * (up < 1 ? 1 : s), e.z, Math.atan2(e.tx, e.tz), s * ES), e.def.fly ? e.phase * 1.3 + 3 : e.phase, e.flash * .1, frozen ? 1 : 0);
      if (up === 1 && (e.hp < e.max || e.def.boss)) this.bar(view.eye, e.x, e.y + (e.def.boss ? 1.3 : 1) * s, e.z, e.def.boss ? 1.3 : .56, e.def.boss ? .11 : .07, e.hp / e.max);
    }
    for (const s of game.shots) {
      if (s.kind === 'ball') { b.draw('ball', place(s.x, s.y, s.z)); if (Math.random() < sim * 40) this.part('puff', s.x, s.y, s.z, 0, .2, 0, .3, .45, PAL.smoke, 0); }
      else { D.set(s.dx || 0, s.dy || 0, s.dz || 1).normalize(); M.compose(P.set(s.x, s.y, s.z), Q.setFromUnitVectors(F, D), S.set(1.2, 1.2, 1.2)); b.draw(s.kind, M); if (s.kind === 'frost' && Math.random() < sim * 30) this.part('spark', s.x, s.y, s.z, 0, 0, 0, .3, .6, PAL.ice, 1); }
    }
    let n = 0;
    for (const p of this.parts) {
      if ((p.life -= dt) <= 0) continue; this.parts[n++] = p;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const fl = p.y < .04 && p.g > 0 ? groundAt(p.x, p.z) : -9; if (p.y < fl) { p.y = fl; p.vy *= -.3; p.vx *= .6; p.vz *= .6; }
      const k = p.life / p.max; b.draw(p.kind, place(p.x, p.y, p.z, p.r + this.t * 3, p.size * (p.kind === 'puff' ? Math.min(1, k * 1.6) * (1.5 - k * .5) : k)), 0, 0, 0, p.color);
    }
    this.parts.length = n; n = 0;
    for (const m of this.beams) {
      if ((m.life -= dt) <= 0) continue; this.beams[n++] = m; D.set(m.b[0] - m.a[0], m.b[1] - m.a[1], m.b[2] - m.a[2]); const l = D.length(), w = m.w * m.life / m.max;
      M.compose(P.set(...m.a), Q.setFromUnitVectors(F, D.normalize()), S.set(w, w, l)); b.draw('beam', M, 0, 0, 0, m.color);
    }
    this.beams.length = n;

    // Aide au placement
    const base = game.map.base, { hover: h, placing, selected: sel } = view, def = placing && game.map.defs[placing];
    if (view.cells) for (const [x, z] of view.cells) b.draw('cell', place(x, base + .042, z));
    if (view.route) this.trail(view.route, view.better ? PAL.green : PAL.gold, placing ? .85 : .4);
    const ghost = def && h && (!h.tower || h.swap);
    this.cursor.visible = !!h; let R = 0, rx = 0, rz = 0;
    if (h) {
      this.cursor.position.set(h.x, base + .05, h.z); this.cursor.material.color.set(h.tower && !h.swap ? 0xffd25a : !def || h.ok ? 0xeaffd0 : 0xff4a3a);
      if (ghost) { const c = h.ok ? null : PAL.red; b.draw(placing + 'g', place(h.x, base + .03, h.z, 0, TS), 0, 0, 0, c); if (!def.building) b.draw(placing + 'gh', place(h.x, base + .03 + def.h[0] * TS, h.z, 0, TS), 0, 0, 0, c); R = def.range ? def.range[0] : def.aura ? 1.5 : 0; rx = h.x; rz = h.z; }
    }
    const show = ghost ? null : sel || (h && h.tower);
    if (show) { R = show.def.range ? show.def.range[show.level - 1] : show.def.aura ? 1.5 : 0; rx = show.x; rz = show.z; }
    this.ring.visible = this.disc.visible = R > 0;
    if (R) for (const m of [this.ring, this.disc]) { m.position.set(rx, base + .056, rz); m.scale.setScalar(R); m.material.color.set(ghost && !h.ok ? 0xff5a4a : 0xffe9a0); }
    b.end();
  }
  bar(eye, x, y, z, w, h, k) {
    D.set(eye.x - x, eye.y - y, eye.z - z); const yaw = Math.atan2(D.x, D.z), pitch = -Math.atan2(D.y, Math.hypot(D.x, D.z));
    Q.setFromEuler(E.set(pitch, yaw, 0, 'YXZ')); const off = P.set(-w / 2, 0, 0).applyQuaternion(Q), ox = x + off.x, oy = y + off.y, oz = z + off.z;
    this.b.draw('barB', M.compose(P.set(ox, oy, oz), Q, S.set(w, h, 1))); k = Math.max(.02, k);
    P.set(w * .03, 0, .004).applyQuaternion(Q); P.x += ox; P.y += oy; P.z += oz;
    this.b.draw('barF', M.compose(P, Q, S.set(w * .94 * k, h * .62, 1)), 0, 0, 0, k > .5 ? BAR[0] : k > .25 ? BAR[1] : BAR[2]);
  }
}
const ES = 1.32, LIE = 3.2, STAY = 30, DEAD = col(0xb0a4a4);      // taille des monstres ; durée au sol des corps, puis des taches
const BLOOD = { gobelin: col(0x55781c), chaman: col(0x55781c), loup: col(0x84160f), brute: col(0x84160f), colosse: col(0x8f1008), dragon: col(0xa8240c), gargouille: col(0x5f2a92), golem: col(0x343c46) };
const BAR = [col(0x6fe04a), col(0xffc42e), col(0xff4a34)];

// Vignettes des bâtiments, rendues une fois au démarrage pour les menus.
export function makeIcons(renderer, geo, foes, size = 144) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 20), out = {}, mat = makeMaterial();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a90, 2.2)); const s = new THREE.DirectionalLight(0xfff0d8, 2.6); s.position.set(-2, 4, 3); scene.add(s);
  const old = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(size, size, false); renderer.setClearColor(0, 0);
  for (const t of TOWER_IDS) {
    const l = Math.min(2, maxLevel(TOWERS[t])), h = TOWERS[t].h[l - 1], g = new THREE.Group(); g.add(new THREE.Mesh(geo[t + l].base, mat)); if (geo[t + l].head) { const m = new THREE.Mesh(geo[t + l].head, mat); m.position.y = h; m.rotation.y = .5; g.add(m); }
    scene.add(g); const top = h + (TOWERS[t].building ? .15 : .28), d = Math.max(1.2, top) * 2.7; cam.position.set(d * .42, top * .5 + d * .5, d * .76); cam.lookAt(0, top * .46, 0); renderer.render(scene, cam); scene.remove(g);
    const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(renderer.domElement, 0, 0); out[t] = c;
  }
  for (const e in foes) {
    const m = new THREE.Mesh(foes[e], mat), B = new THREE.Box3().setFromBufferAttribute(foes[e].attributes.position), c = B.getCenter(new THREE.Vector3()), d = Math.max(B.max.y - B.min.y, (B.max.x - B.min.x) * .8, (B.max.z - B.min.z) * .8) * 2.7;
    m.rotation.y = .55; scene.add(m); cam.position.set(0, c.y + d * .3, d); cam.lookAt(0, c.y, 0); renderer.render(scene, cam); scene.remove(m);
    const k = document.createElement('canvas'); k.width = k.height = size; k.getContext('2d').drawImage(renderer.domElement, 0, 0); out[e] = k;
  }
  renderer.setPixelRatio(pr); renderer.setSize(old.x, old.y, false); return out;
}
