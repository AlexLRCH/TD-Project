import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { COLS, ROWS, FLOOR, SEND_IDS, ENEMIES, DUEL, TOWER_SCALE, cellX, cellZ, cellKey, waveInfo, mapOf } from './config.js';
import { Game, migrate } from './game.js';
import { makeWorld, makeSky, RIVAL } from './world.js';
import { Renderer3D, makeIcons } from './render.js';
import { makePanels, waveText } from './panels.js';
import { makeHud } from './hud.js';
import { XR } from './xr.js';
import { initAudio, setSound, sfx, tickMusic } from './audio.js';

const store = { get(k) { try { return JSON.parse(localStorage.getItem('brumeval.' + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('brumeval.' + k) : localStorage.setItem('brumeval.' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } } };
const $ = id => document.getElementById(id);

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setFramebufferScaleFactor(1.15);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene(), rig = new THREE.Group(), camera = new THREE.PerspectiveCamera(42, 1, .05, 260); scene.add(rig); rig.add(camera);
// Vue de départ par mode : position de la caméra, puis point regardé.
const VIEWS = { classique: [[0, 15.1, 11.6], [0, 0, 1.45]], labyrinthe: [[0, 17.2, 12.7], [0, 0, .75]], duel: [[4, 18.2, 13.6], [4, 0, .4]] };
const controls = new OrbitControls(camera, renderer.domElement); Object.assign(controls, { enableDamping: true, minDistance: 5, maxDistance: 32, maxPolarAngle: 1.35 });
controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE }; controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };

scene.add(new THREE.HemisphereLight(0xdcecff, 0x8a6a74, 1.75));
const sun = new THREE.DirectionalLight(0xffe2b8, 2.7); sun.position.set(-9, 15, -7); sun.castShadow = true; scene.add(sun);
Object.assign(sun.shadow.camera, { left: -11.5, right: 11.5, top: 11, bottom: -11, near: 1, far: 38 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;

// Les ombres couvrent toute la carte, qui recule quand elle est plus longue.
const lightUp = top => { const z = top / 2, k = 1 - top * .04; sun.target.position.set(0, 0, z); sun.target.updateMatrixWorld(); sun.position.set(-9, 15, z - 7); Object.assign(sun.shadow.camera, { left: -11.5 * k, right: 11.5 * k, top: 11 * k, bottom: -11 * k }); sun.shadow.camera.updateProjectionMatrix(); };

const game = new Game(), view3d = new Renderer3D(scene), world = makeWorld(view3d.mat), sky = makeSky(); scene.add(world.group); rig.add(sky.group);
const twin = new Renderer3D(world.rival, view3d), rivalEye = new THREE.Vector3();      // l'arène adverse
const app = {
  game, renderer, rig, controls, ui: { menu: 'title', placing: null, selected: null, toast: null, tab: 'build', spy: false }, hover: null, rayObj: new THREE.Ray(),
  opts: { difficulty: 'normal', map: 'classique', hand: 'right', sound: true, ...store.get('opts') }, icons: makeIcons(renderer, view3d.geo, view3d.foes), paint: null,
  // Une partie sauvegardée par mode de jeu.
  saves: { classique: migrate(store.get('save')), labyrinthe: migrate(store.get('save.labyrinthe')) }, get save() { return this.saves[this.opts.map]; },
};
app.opts.map = mapOf(app.opts.map);
const { ui } = app; setSound(app.opts.sound);
app.panels = makePanels(app);
const sign = app.panels.sign; sign.mesh.position.set(-.9, 2.6, -10.2); sign.mesh.rotation.x = -.6; sign.mesh.visible = true; sign.mesh.renderOrder = 6; world.rival.add(sign.mesh);

// ---- Viser : panneaux d'abord, puis tours, puis cases ----
const BOX = new THREE.Box3(), PT = new THREE.Vector3(), PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.03), DEEP = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR); let hoverId = '';
app.pointRay = ray => {
  let hit = null; app.hover = null; for (const p of app.panels.all) p.hover = null; app.button = null;
  if (ray) {
    for (const p of app.panels.all) if (p !== app.panels.toast) { const h = p.hit(ray); if (h && (!hit || h.t < hit.t)) hit = h; }
    if (hit) { hit.panel.hover = app.button = hit.id; hit.point = ray.at(hit.t, new THREE.Vector3()); }
    else if (!ui.menu) hit = app.aim(ray);
  }
  const id = !ui.menu || hit?.panel ? (app.button || (app.hover ? app.hover.c + ',' + app.hover.r : '')) : ''; const changed = id !== hoverId && id !== ''; if (changed && app.button) sfx('hover'); hoverId = id;
  return hit && { ...hit, changed };
};
app.aim = ray => {
  let best = null, t = Infinity;
  for (const w of game.towers.values()) { const h = (w.def.h[w.level - 1] + (w.def.building ? .05 : .22)) * TOWER_SCALE; BOX.min.set(w.x - .42, w.y, w.z - .42); BOX.max.set(w.x + .42, w.y + h, w.z + .42); if (ray.intersectBox(BOX, PT)) { const d = PT.distanceTo(ray.origin); if (d < t) { t = d; best = { c: w.c, r: w.r, tower: w, point: PT.clone() }; } } }
  if (!best && ray.intersectPlane(PLANE, PT)) {
    const at = () => [Math.round(PT.x + (COLS - 1) / 2), Math.round(PT.z + (ROWS - 1) / 2)], low = game.land.low; let [c, r] = at(); if (!game.inGrid(c, r)) return null;
    if (low.has(cellKey(c, r))) { ray.intersectPlane(DEEP, PT); if (game.map.maze) { [c, r] = at(); if (!low.has(cellKey(c, r))) return { t: PT.distanceTo(ray.origin), point: PT.clone() }; } }      // au-dessus du chemin, le rayon descend jusqu'au fond
    t = PT.distanceTo(ray.origin); best = { c, r, tower: game.towerAt(c, r), point: PT.clone() }; }
  if (!best) return null;
  app.hover = { c: best.c, r: best.r, x: cellX(best.c), z: cellZ(best.r), tower: best.tower, ok: ui.placing ? !game.refusal(ui.placing, best.c, best.r) : game.isFree(best.c, best.r), swap: !!ui.placing && game.replaces(ui.placing, best.c, best.r) };
  return { t, point: best.point };
};
app.zoomPoint = () => app.hover ? PT.set(app.hover.x, 0, app.hover.z).clone() : new THREE.Vector3();

// ---- Actions communes à la VR et à l'écran ----
const toast = (text, sub = '', time = 2.6) => { ui.toast = { text, sub, until: performance.now() + time * 1000 }; };
app.clickBoard = () => {
  const h = app.hover; if (!h) { ui.selected = null; return; }
  if (h.tower && !h.swap) { ui.selected = ui.selected === h.tower ? null : h.tower; ui.placing = null; sfx('click'); return; }
  if (!ui.placing) { if (ui.selected) ui.selected = null; else if (game.isFree(h.c, h.r)) toast('Choisis d’abord une tour', xr.session ? 'sur la tablette, dans ton autre main' : 'dans la barre du bas'); return; }
  game.build(ui.placing, h.c, h.r); if (brick()) app.paint = { c: h.c, r: h.r };
};
// Labyrinthe, gâchette ou bouton maintenu avec la tour la moins chère : on trace un mur case après case.
const brick = () => !!ui.placing && !!game.map.defs[ui.placing].brick;
app.drawWall = () => {
  const p = app.paint, h = app.hover; if (!p || !h || ui.menu || !brick() || (h.c === p.c && h.r === p.r)) return;
  p.c = h.c; p.r = h.r; if (h.tower) return; const why = game.refusal(ui.placing, h.c, h.r); if (!why || why === 'gold') game.build(ui.placing, h.c, h.r); if (why === 'gold') app.paint = null;
};
app.trigger = h => {
  initAudio(); app.xr.rig.updateMatrixWorld(true); app.pointRay(app.xr.ray(h, app.rayObj)); app.xr.pulse(h, .35, 18);
  if (app.button) { sfx('click'); app.act(app.button); } else if (!ui.menu && !app.panels.all.some(p => p.hit(app.rayObj) && p !== app.panels.toast)) app.clickBoard();
};
app.offTrigger = () => { if (!ui.menu) toast(`Tu vises avec la main ${app.opts.hand === 'right' ? 'droite' : 'gauche'}`, 'à changer dans le menu pause'); };
app.cycle = d => { if (ui.menu) return; ui.tab = 'build'; const T = Object.keys(game.map.defs), i = T.indexOf(ui.placing); ui.placing = T[(i + d + T.length + (i < 0 && d < 0 ? 1 : 0)) % T.length]; ui.selected = null; sfx('hover'); };
app.autoPause = () => { if (!ui.menu && game.phase === 'play') app.act('pause'); };
const homeView = (x = 0) => {
  if (renderer.xr.isPresenting) return; const [p, q] = VIEWS[game.mapId];
  if (ui.spy) { controls.target.set(...RIVAL.at); camera.position.set(...RIVAL.at).add(L.set(RIVAL.yaw * 5.6, 8.2, 5.6).multiplyScalar(innerWidth < innerHeight ? 1.4 : 1)); return; }
  const tall = innerWidth < innerHeight; if (tall && game.duel) x -= p[0];      // en portrait, l'île adverse ne tient pas : on cadre la nôtre
  camera.position.set(...p); camera.position.y *= tall ? 1.4 : 1; camera.position.z *= tall ? 1.4 : 1; controls.target.set(...q); camera.position.x += x; controls.target.x += x;
};
const start = () => { ui.tab = 'build'; ui.spy = false; homeView(); ui.menu = null; ui.selected = null; ui.placing = 'archer'; app.paint = null; game.paused = false; };
const toMenu = () => { ui.tab = 'build'; ui.spy = false; game.reset(app.opts.difficulty, app.opts.map); game.phase = 'menu'; ui.menu = 'title'; ui.selected = null; ui.placing = null; homeView(-3.2); };      // le menu occupe la gauche
app.act = id => {
  initAudio(); const [a, b] = id.split(':'), playing = !ui.menu && game.phase === 'play';
  if (a === 'pick') { if (b !== 'none' && !game.map.defs[b]) return; ui.tab = 'build'; if (ui.spy && b !== 'none') app.act('spy'); ui.placing = b === 'none' || ui.placing === b ? null : b; ui.selected = null; }
  else if (a === 'wave') { if (playing && game.duel) { ui.tab = ui.tab === 'send' ? 'build' : 'send'; ui.selected = null; if (ui.tab === 'send') ui.placing = null; } else if (playing) game.callWave(); }
  else if (a === 'send') { if (playing && game.duel) game.duel.send(game, b); }
  else if (a === 'spy') { if (playing && game.duel) { ui.spy = !ui.spy; ui.selected = null; if (xr.session) xr.recenter(); else homeView(); } }
  else if (a === 'speed') game.speed = game.speed % 3 + 1;
  else if (a === 'pause') { if (playing) { ui.menu = 'pause'; game.paused = true; } }
  else if (a === 'resume') { ui.menu = null; game.paused = false; }
  else if (a === 'upgrade') { if (ui.selected) game.upgrade(ui.selected); }
  else if (a === 'quickUpgrade') { const t = app.hover?.tower || ui.selected; if (playing && t) { if (game.upgradeCost(t) === null) toast('Niveau maximum atteint'); else game.upgrade(t); } }
  else if (a === 'sell') { if (ui.selected && game.sell(ui.selected)) ui.selected = null; }
  else if (a === 'close') ui.selected = null;
  else if (a === 'cancel') { if (ui.selected) ui.selected = null; else ui.placing = null; }
  else if (a === 'diff') app.opts.difficulty = b;
  else if (a === 'map') { if (ui.menu === 'title') { app.opts.map = mapOf(b); toMenu(); } }
  else if (a === 'hand') app.opts.hand = app.opts.hand === 'right' ? 'left' : 'right';
  else if (a === 'sound') { app.opts.sound = !app.opts.sound; setSound(app.opts.sound); }
  else if (a === 'new') { app.setSave(null, app.opts.map); game.reset(app.opts.difficulty, app.opts.map); start(); if (game.duel) toast('Prépare tes défenses', `les portails ouvrent dans ${DUEL.prep} secondes`, 5); else if (game.map.maze) toast('Dessine ton labyrinthe', 'aucun monstre ne doit atteindre la zone bleue, au fond', 5); else toast('Place tes premières tours', 'puis lance la vague 1 quand tu es prêt', 4); }
  else if (a === 'load') { if (app.save) { game.load(app.save); start(); } }
  else if (a === 'endless') { game.continueEndless(); start(); }
  else if (a === 'quit') toMenu();
  else if (a === 'recenter') { ui.spy = false; app.xr.recenter(); ui.menu = null; game.paused = false; }
  else if (a === 'exitvr') app.xr.exit();
  else if (a === 'vr' || a === 'ar') app.xr.enter(a === 'vr' ? 'immersive-vr' : 'immersive-ar').catch(e => { $('xrNote').textContent = 'La VR n’a pas pu démarrer : ' + e.message; });
  if (['diff', 'map', 'hand', 'sound'].includes(a)) store.set('opts', app.opts);
};
app.setSave = (s, id = game.mapId) => { app.saves[id] = s; store.set(id === 'classique' ? 'save' : 'save.' + id, s); };

// ---- Réactions aux événements du jeu ----
const L = new THREE.Vector3(), eye = new THREE.Vector3(), INV = new THREE.Matrix4();
const panOf = d => d?.x === undefined ? 0 : L.set(d.x, 0, d.z).applyMatrix4(INV).normalize().x * .8;
const say = (n, d, vol = 1) => sfx(n, panOf(d), vol);
const NO = { gold: ['Pas assez d’or'], block: ['Le passage doit rester ouvert', 'les monstres ont besoin d’un chemin jusqu’à la zone'], monster: ['Un monstre est sur cette case'], sell: ['Vente impossible pour l’instant', 'attends qu’il n’y ait plus de monstres chez toi'], closed: ['Les portails sont encore fermés', 'profites-en pour bâtir'], locked: ['Ces monstres viendront plus tard'], crowd: ['Le portail adverse est saturé', 'attends un instant'] };
const SHOT = { arrow: 'arrow', ball: 'ball', frost: 'frost', beam: 'beam', chain: 'chain' };
game.on((type, d) => {
  if (type === 'reset') { world.show(game.mapId); view3d.setMap(game.mapId); lightUp(game.map.top); }
  view3d.event(type, d); if (type === 'reset' && game.duel) { twin.event('reset', {}); const seen = new Set(); game.duel.foe.on((t, e) => { const k = t + (e.def?.boss || t === 'send' ? e.type : ''), first = !seen.has(k); seen.add(k); foeEvent(t, e, first); }); }
  if (type === 'shoot') say(SHOT[d.def.attack], d, .4); else if (type === 'boom') say('boom', d, .5); else if (type === 'kill') say(d.def.boss ? 'boss' : 'kill', d, d.def.boss ? 1.4 : .6);
  else if (type === 'build' || type === 'upgrade' || type === 'sell') { say(type, d); app.xr.pulse(app.xr.pointer(), .7, 45); }
  else if (type === 'deny') { sfx('deny'); if (NO[d.why]) toast(...NO[d.why]); app.xr.pulse(app.xr.pointer(), .4, 90); }
  else if (type === 'interest' || type === 'pay') sfx('interest', 0, type === 'pay' ? .9 : .5);
  else if (type === 'send') { sfx('send'); app.xr.pulse(app.xr.pointer(), .6, 40); }
  else if (type === 'open') { sfx('horn'); toast('Les portails sont ouverts', 'chaque monstre envoyé augmente ton revenu', 4.5); }
  else if (type === 'rank') { sfx('clear'); if (d.fresh.length) toast(`Rang ${d.n}`, `tu peux envoyer : ${d.fresh.map(t => ENEMIES[t].name.toLowerCase()).join(' et ')}`, 3.2); }
  else if (type === 'storm') { sfx('horn'); toast('Mort subite', 'chaque minute, les portails lâchent aussi leurs propres monstres', 5); }
  else if (type === 'leak') { say('leak', d); if (game.map.maze) world.breach(d.x); app.xr.pulse(app.xr.pointer(), 1, 160); app.xr.pulse(app.xr.other(), 1, 160); }
  else if (type === 'wave') { sfx('horn'); toast(waveInfo(d.n).some(w => w.boss) ? `Vague ${d.n} : un boss approche` : `Vague ${d.n}`, waveText(d.n), 3.2); }
  else if (type === 'clear' && game.phase === 'play') { sfx('clear'); toast('Vague repoussée', `+${d.bonus} or${d.income ? `, et +${d.income} or des mines` : ''}`); }
  else if (type === 'won' || type === 'lost') { sfx(type); ui.menu = 'end'; ui.selected = null; ui.placing = null; app.setSave(null); }
  if (['build', 'upgrade', 'sell', 'clear'].includes(type) && !game.pendingWaves.length && game.phase === 'play' && (game.wave || type === 'clear')) app.setSave(game.serialize());
});

// Ce qui se passe dans l'arène adverse : presque muet, sauf quand il perd une vie ou envoie un boss.
function foeEvent(type, d, first) {
  if (!['reset', 'pay', 'deny', 'send'].includes(type)) twin.event(type, d);
  if (type === 'leak') { world.breach(d.x, true); sfx('strike', .5, .8); if (first) toast('Touché !', 'l’adversaire perd une vie', 3); }
  else if (type === 'send' && ENEMIES[d.type].boss) { sfx('horn', 0, .6); if (first) toast('Ton adversaire envoie un boss', ENEMIES[d.type].name.toLowerCase(), 3); }
}

// ---- Casque ----
const xr = app.xr = new XR(app);
toMenu();
app.onXR = on => {
  controls.enabled = !on; sky.group.visible = !(on && xr.passthrough); sun.shadow.mapSize.setScalar(on ? 1536 : 2048); sun.shadow.map?.dispose(); sun.shadow.map = null; slow = 0; quality = 2; renderer.shadowMap.autoUpdate = true; sun.castShadow = true;
  for (const p of app.panels.all) p.mesh.visible = false;
  if (on) { if (game.phase === 'play' && (game.wave || game.duel)) { ui.menu = 'pause'; game.paused = true; } } else { homeView(); camera.fov = 42; camera.near = .05; resize(); app.autoPause(); }
};
(async () => {
  const note = $('xrNote'); let vr = false, ar = false;
  if (navigator.xr) { try { vr = await navigator.xr.isSessionSupported('immersive-vr'); ar = await navigator.xr.isSessionSupported('immersive-ar'); } catch { /* bloqué par la page hôte */ } }
  $('vrBtn').hidden = !vr; $('arBtn').hidden = !ar; if (vr) $('playBtn').classList.remove('go');
  note.textContent = vr ? '' : 'Ici tu joues à la souris. Pour la VR, ouvre le jeu dans le navigateur du Quest, depuis son adresse web à lui.';
})();

// ---- Souris et tactile ----
const RC = new THREE.Raycaster(), ndc = new THREE.Vector2(); let mouse = null, downAt = null;
const aimAt = e => { const r = renderer.domElement.getBoundingClientRect(); mouse = ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2).clone(); };
const el = renderer.domElement; el.addEventListener('pointermove', aimAt); el.addEventListener('pointerleave', () => { mouse = null; }); el.addEventListener('contextmenu', e => e.preventDefault());
el.addEventListener('pointerdown', e => {
  aimAt(e); downAt = [e.clientX, e.clientY, e.button];
  if (e.button === 0 && e.pointerType === 'mouse' && brick() && !ui.menu && !xr.session) { camera.updateMatrixWorld(); RC.setFromCamera(mouse, camera); app.hover = null; app.aim(RC.ray); if (app.hover && !app.hover.tower) { app.clickBoard(); downAt = null; } }
});
addEventListener('pointerup', () => { app.paint = null; });
el.addEventListener('pointerup', e => { if (!downAt || downAt[2] !== 0 || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8 || ui.menu || xr.session) return; aimAt(e); camera.updateMatrixWorld(); RC.setFromCamera(mouse, camera); app.hover = null; app.aim(RC.ray); app.clickBoard(); if (e.pointerType !== 'mouse') mouse = null; });
addEventListener('keydown', e => {
  if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return; const n = +e.key;
  const send = game.duel && ui.tab === 'send', keys = send ? SEND_IDS : Object.keys(game.map.defs); if (n >= 1 && n <= keys.length && !ui.menu) app.act((send ? 'send:' : 'pick:') + keys[n - 1]); else if (e.key === 'Escape') { if (ui.selected || ui.placing) app.act('cancel'); else app.act(ui.menu === 'pause' ? 'resume' : 'pause'); }
  else if (e.key === ' ') { e.preventDefault(); app.act('wave'); } else if (e.key === 'u') app.act('quickUpgrade');
});
function resize() { if (renderer.xr.isPresenting) return; const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < 1 ? 62 : 42; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---- Boucle ----
const hud = makeHud(app); let last = 0, hudT = 0, cells = null, cellsKey = '', slow = 0, quality = 2, tick = 0;
function freeCells() { const k = game.mapId + game.version; if (k !== cellsKey) { cellsKey = k; cells = []; for (let r = game.map.top; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (game.isFree(c, r)) cells.push([cellX(c), cellZ(r)]); } return cells; }
renderer.setAnimationLoop((time, frame) => {
  const dt = Math.min(.1, Math.max(0, (time - last) / 1000)), presenting = renderer.xr.isPresenting; last = time; tick++;
  if (ui.toast && performance.now() > ui.toast.until) ui.toast = null;
  if (ui.selected && !game.towers.has(cellKey(ui.selected.c, ui.selected.r))) ui.selected = null;
  if (presenting) {
    xr.update(frame, dt); eye.copy(xr.head); INV.copy(camera.matrixWorld).invert();
    // Si le casque peine, on allège les ombres plutôt que de saccader.
    const target = 1 / (xr.session?.frameRate || 72); slow = dt > target * 1.4 ? slow + 1 : Math.max(0, slow - .25);
    if (slow > 90 && quality > 0) { slow = 0; quality--; if (quality === 1) renderer.shadowMap.autoUpdate = false; else sun.castShadow = false; }
    if (quality === 1 && tick % 3 === 0) renderer.shadowMap.needsUpdate = true;
  } else {
    controls.update(); camera.updateMatrixWorld(); eye.setFromMatrixPosition(camera.matrixWorld); INV.copy(camera.matrixWorld).invert(); app.hover = null;
    if (mouse && !ui.menu) { RC.setFromCamera(mouse, camera); app.aim(RC.ray); }
  }
  app.drawWall(); game.update(dt);
  // Labyrinthe : trajet actuel, ou celui qu'on obtiendrait en construisant sur la case visée.
  const h = app.hover, peek = game.map.maze && !ui.menu && ui.placing && h && !h.tower && game.isFree(h.c, h.r) ? game.preview(h.c, h.r) : null; app.peek = peek;
  const route = game.map.maze && game.phase === 'play' ? peek?.ok() ? peek.route : game.route : null;
  view3d.frame(game, dt, { eye, placing: ui.menu ? null : ui.placing, hover: ui.menu ? null : app.hover, selected: ui.selected, cells: ui.placing && !ui.menu ? freeCells() : null, route, better: !!route && route.len > game.route.len + .05 });
  if (game.duel) { const foe = game.duel.foe; foe.paused = game.paused || game.phase !== 'play'; foe.speed = game.speed; world.rival.updateWorldMatrix(true, false); twin.frame(foe, dt, { eye: world.rival.worldToLocal(rivalEye.copy(eye)), placing: null, hover: null, selected: null, cells: null, route: null }); sign.update(dt); sign.mesh.visible = !ui.spy || renderer.xr.isPresenting; }
  world.update(time / 1000); sky.update(time / 1000); if (presenting) for (const p of app.panels.all) p.update(dt);
  tickMusic(game.enemies.length > 0 && !game.paused); if ((hudT -= dt) <= 0) { hudT = .08; hud(presenting); }
  renderer.render(scene, camera);
});
document.fonts?.load('700 40px Almendra').then(() => Promise.all(['400', '700', '800'].map(w => document.fonts.load(`${w} 40px "Alegreya Sans"`)))).then(() => { for (const p of [...app.panels.all, sign]) p.last = null; });
window.brumeval = app;   // pratique pour déboguer depuis la console
document.body.classList.add('ready');
