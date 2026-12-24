// Joue dans un Quest 3 simulé (IWER) : node test/vr.mjs <dossier> [vr|ar|gaucher|labyrinthe]
import fs from 'fs'; import { serve, launch, root } from './screen.mjs';
const out = process.argv[2] || '.', mode = process.argv[3] || 'vr', s = await serve(), b = await launch(), p = await b.newPage({ viewport: { width: 1100, height: 900 } }), errs = []; let ok = 0, ko = 0;
const check = (n, v, x = '') => { v ? ok++ : ko++; console.log(v ? 'ok ' : 'KO ', n, x); };
p.setDefaultTimeout(6000); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 500)); }); p.on('pageerror', e => errs.push('PAGE ' + e.message + (e.stack || '').slice(0, 400)));
await p.addInitScript(fs.readFileSync(root + '/node_modules/iwer/build/iwer.min.js', 'utf8') + `;
  window.dev = new IWER.XRDevice(IWER.metaQuest3); dev.installRuntime({ forceInstall: true }); dev.stereoEnabled = false; dev.position.set(0, 1.55, 0); dev.quaternion.set(-.24, 0, 0, .971);
  dev.controllers.right.position.set(.22, 1.25, -.25); dev.controllers.left.position.set(-.27, 1.08, -.3); dev.controllers.left.quaternion.set(.05, 0, 0, .998);`);
await p.goto(`http://localhost:${s.address().port}/`); await p.waitForSelector('body.ready');
const wait = ms => p.waitForTimeout(ms), st = f => p.evaluate(f), shot = n => p.screenshot({ path: `${out}/${mode}-${n}.png` });
await p.evaluate(() => {
  // Oriente une manette vers un point du monde de jeu.
  window.aim = (side, w) => { const app = brumeval, rig = app.rig; rig.updateMatrixWorld(true); const V = rig.position.constructor, q = app.renderer.xr.getCamera().quaternion.constructor, t = rig.worldToLocal(new V(...w)), c = dev.controllers[side], d = t.sub(new V(c.position.x, c.position.y, c.position.z)).normalize(), r = new q().setFromUnitVectors(new V(0, 0, -1), d); c.quaternion.set(r.x, r.y, r.z, r.w); };
  window.btn = id => { for (const pn of brumeval.panels.all) if (pn.mesh.visible) { const k = pn.buttons.find(x => x.id === id); if (k) { pn.mesh.updateWorldMatrix(true, false); const V = brumeval.rig.position.constructor; return new V(((k.x + k.w / 2) / pn.pw - .5) * pn.w, (.5 - (k.y + k.h / 2) / pn.ph) * pn.h, 0).applyMatrix4(pn.mesh.matrixWorld).toArray(); } } return null; };
  window.cell = (c, r) => [c - 7.5, .03, r - 5.5];
});
let hand = 'right'; const press = async (side, id) => { await p.evaluate(([a, i]) => dev.controllers[a].updateButtonValue(i, 1), [side, id]); await wait(140); await p.evaluate(([a, i]) => dev.controllers[a].updateButtonValue(i, 0), [side, id]); await wait(140); };
const click = async id => { const w = await p.evaluate(i => btn(i), id); if (!w) { check('bouton ' + id, false, 'introuvable'); return; } await p.evaluate(([h, w]) => aim(h, w), [hand, w]); await wait(160); await press(hand, 'trigger'); };
const cellClick = async (c, r) => { await p.evaluate(([h, c, r]) => aim(h, cell(c, r)), [hand, c, r]); await wait(160); await press(hand, 'trigger'); };

check('bouton VR visible', await p.isVisible('#vrBtn')); await p.click(mode === 'ar' ? '#arBtn' : '#vrBtn'); await wait(900);
check('session ouverte', await st(() => brumeval.renderer.xr.isPresenting)); await shot('1-menu');
if (mode === 'gaucher') { await click('hand'); hand = 'left'; check('main gauche', await st(() => brumeval.opts.hand === 'left')); await wait(200); }
await click('diff:facile'); check('difficulté', await st(() => brumeval.opts.difficulty === 'facile'));
if (mode === 'labyrinthe') { await click('map:labyrinthe'); check('choix du mode', await st(() => brumeval.opts.map === 'labyrinthe' && brumeval.ui.menu === 'title')); await wait(400); await shot('1-menu'); }
await click('new'); check('partie lancée', await st(() => brumeval.ui.menu === null && brumeval.game.phase === 'play'));
if (mode === 'labyrinthe') {
  const over = async (c, r) => { await p.evaluate(([h, c, r]) => aim(h, [c - 7.5, -.87, r - 5.5]), [hand, c, r]); await wait(110); };
  await over(1, 8); await st(() => dev.controllers.right.updateButtonValue('trigger', 1)); await wait(140); for (let c = 2; c <= 9; c++) await over(c, 8); await st(() => dev.controllers.right.updateButtonValue('trigger', 0)); await wait(140);
  check('mur tracé gâchette maintenue', await st(() => brumeval.game.towers.size === 9), await st(() => [...brumeval.game.towers.values()].map(t => t.c + ',' + t.r).join(' '))); await over(12, 8); check('gâchette relâchée', await st(() => brumeval.game.towers.size === 9)); await over(10, 8); await wait(300); await shot('2-trace');
  await click('pick:canon'); await over(8, 8); await wait(150); await press('right', 'trigger'); check('le canon remplace un archer', await st(() => brumeval.game.towerAt(8, 8).type === 'canon'));
  await st(() => { const g = brumeval.game; g.gold = 9e3; for (let c = 10; c <= 13; c++) g.build('archer', c, 8); }); await click('pick:archer'); await st(() => { dev.controllers.right.position.x = 1; }); await wait(100); await over(14, 8); await press('right', 'trigger'); check('blocage refusé', await st(() => !brumeval.game.towerAt(14, 8) && brumeval.ui.toast?.text.includes('ouvert'))); await wait(200); await shot('3-bouche'); await st(() => { dev.controllers.right.position.x = .22; });
  await st(() => { const g = brumeval.game; for (let c = 14; c >= 2; c--) g.build(['archer', 'archer', 'givre', 'archer', 'foudre', 'arcane'][c % 6], c, 6); for (const t of g.towers.values()) if (t.c % 3 === 0) g.upgrade(t); g.lives = 99; g.on((t, d) => { if (t === 'spawn') d.hp = d.max *= 40; }); }); await press('left', 'x-button'); await wait(6500); check('les monstres suivent le labyrinthe', await st(() => brumeval.game.enemies.length > 0 && brumeval.game.route.len > 28)); await shot('4-vague');
  await st(() => { const g = brumeval.game; g.spawn({ type: 'brute', wave: 1 }); const e = window.E1 = g.enemies.at(-1); e.hp = e.max = 1e9; e.x = 2.5; e.z = -7; e.path = [[2.5, -8]]; e.i = 0; e.rest = 1; }); await p.waitForFunction(() => brumeval.game.lives < 99).catch(() => {}); await wait(150); check('zone atteinte : une vie, puis retour au portail', await st(() => brumeval.game.lives === 98 && E1.z > 2 && !E1.dead), await st(() => brumeval.game.lives + ' vies')); await shot('5-zone');
  console.log(`${mode} : ${ok} réussis, ${ko} échoués`, errs.length ? '\nERREURS ' + [...new Set(errs)].slice(0, 5).join('\n') : ', aucune erreur'); await b.close(); s.close(); process.exit(ko || errs.length ? 1 : 0);
}
await cellClick(4, 3); check('tour posée à la case visée', await st(() => !!brumeval.game.towerAt(4, 3)));
await cellClick(5, 5); check('refus sur le chemin', await st(() => !brumeval.game.towerAt(5, 5)));
await click('pick:givre'); check('choix sur la tablette', await st(() => brumeval.ui.placing === 'givre')); await cellClick(3, 4); check('givre posé', await st(() => brumeval.game.towerAt(3, 4)?.type === 'givre'));
await p.evaluate(h => { aim(h, cell(6, 4)); }, hand); await wait(250); await shot('2-placement');
if (mode === 'vr') {
  const off = 'left';
  await cellClick(4, 3); check('sélection de la tour', await st(() => brumeval.ui.selected?.c === 4)); await st(() => { brumeval.game.gold = 900; }); await wait(400); await shot('3-tour'); await click('upgrade'); check('amélioration au panneau', await st(() => brumeval.game.towerAt(4, 3).level === 2));
  await p.evaluate(() => aim('right', cell(3, 4))); await wait(150); await press('right', 'a-button'); check('A améliore la tour visée', await st(() => brumeval.game.towerAt(3, 4).level === 2));
  await press('right', 'b-button'); check('B annule', await st(() => !brumeval.ui.selected)); await press(off, 'y-button'); check('Y change la vitesse', await st(() => brumeval.game.speed === 2)); await press(off, 'x-button'); check('X lance la vague', await st(() => brumeval.game.wave === 1));
  await st(() => dev.controllers.right.updateAxes('thumbstick', 1, 0)); await wait(200); await st(() => dev.controllers.right.updateAxes('thumbstick', 0, 0)); await wait(150); check('stick droit change de tour', await st(() => !!brumeval.ui.placing), await st(() => brumeval.ui.placing));
  const rig = () => st(() => ({ s: brumeval.rig.scale.x, x: brumeval.rig.position.x, y: brumeval.rig.position.y, r: brumeval.xr.yaw, t: brumeval.xr.tilt })); let r0 = await rig();
  await st(() => dev.controllers.right.updateButtonValue('squeeze', 1)); await wait(150); await st(() => { dev.controllers.right.position.x += .1; }); await wait(200); let r1 = await rig(); check('saisir déplace la carte de 10 cm', Math.abs((r0.x - r1.x) / r0.s - .1) < .01 && Math.abs(r0.s - r1.s) < 1e-6, ((r0.x - r1.x) / r0.s).toFixed(3));
  await st(() => dev.controllers.left.updateButtonValue('squeeze', 1)); await wait(150); r0 = await rig(); await st(() => { const [a, c] = [dev.controllers.left.position, dev.controllers.right.position]; for (const k of ['x', 'y', 'z']) { const m = (a[k] + c[k]) / 2; a[k] = m + (a[k] - m) * 1.5; c[k] = m + (c[k] - m) * 1.5; } }); await wait(200); r1 = await rig(); check('écarter les mains agrandit ×1,5', Math.abs(r0.s / r1.s - 1.5) < .02, (r0.s / r1.s).toFixed(2));
  await st(() => { dev.controllers.left.updateButtonValue('squeeze', 0); dev.controllers.right.updateButtonValue('squeeze', 0); dev.controllers.left.position.set(-.27, 1.08, -.3); dev.controllers.right.position.set(.22, 1.25, -.25); }); await wait(100);
  r0 = await rig(); await st(() => dev.controllers.left.updateAxes('thumbstick', 1, 0)); await wait(300); await st(() => dev.controllers.left.updateAxes('thumbstick', 0, 0)); await wait(100); r1 = await rig(); check('stick gauche tourne la carte', Math.abs(r1.r - r0.r) > .05, (r1.r - r0.r).toFixed(2));
  await st(() => dev.controllers.left.updateAxes('thumbstick', 0, -1)); await wait(300); await st(() => dev.controllers.left.updateAxes('thumbstick', 0, 0)); await wait(100); const r2 = await rig(); check('stick gauche incline la carte', r2.t - r1.t > .05, (r2.t - r1.t).toFixed(2));
  await press('left', 'thumbstick'); r1 = await rig(); check('clic stick recentre', Math.abs(r1.s - await st(() => brumeval.xr.homeScale)) < .01);
  await cellClick(4, 4); await st(() => { brumeval.game.gold = 3000; for (const [t, c, r] of [['canon', 3, 3], ['foudre', 5, 4], ['arcane', 3, 7], ['mine', 11, 1]]) brumeval.game.build(t, c, r); aim('right', cell(6, 4)); }); await wait(2500); check('les monstres avancent', await st(() => brumeval.game.enemies.length > 0 || brumeval.game.kills > 0)); await shot('4-vague');
  await st(() => { const g = brumeval.game; g.gold = 1000; g.interestIn = .02; }); await wait(350); check('intérêts versés', await st(() => brumeval.game.interestLast.gain === 20)); await shot('4b-interets');
  await click('pause'); check('pause', await st(() => brumeval.game.paused && brumeval.ui.menu === 'pause')); await wait(200); await shot('5-pause'); await click('resume'); check('reprise', await st(() => !brumeval.game.paused));
  await st(() => { const g = brumeval.game; g.lives = 1; g.spawn({ type: 'loup', wave: 1 }); g.enemies.at(-1).d = 1e3; }); await wait(400); check('écran de fin', await st(() => brumeval.ui.menu === 'end')); await shot('6-fin'); await click('quit'); await wait(200); check('retour au menu', await st(() => brumeval.ui.menu === 'title'));
  await st(() => brumeval.xr.exit()); await wait(400); check('sortie propre', await st(() => !brumeval.renderer.xr.isPresenting && brumeval.rig.scale.x === 1)); await shot('7-apres');
}
console.log(`${mode} : ${ok} réussis, ${ko} échoués`, errs.length ? '\nERREURS ' + [...new Set(errs)].slice(0, 5).join('\n') : ', aucune erreur'); await b.close(); s.close(); process.exit(ko || errs.length ? 1 : 0);
