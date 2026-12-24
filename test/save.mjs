// Sauvegarde automatique, reprise, victoire, mode infini et petits écrans : node test/save.mjs <dossier>
import { serve, launch } from './screen.mjs';
const out = process.argv[2] || '.', s = await serve(), b = await launch(), errs = []; let ko = 0; const check = (n, v, x = '') => { if (!v) ko++; console.log(v ? 'ok ' : 'KO ', n, x); };
const p = await b.newPage({ viewport: { width: 900, height: 700 } }); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message)); const st = (f, a) => p.evaluate(f, a), url = `http://localhost:${s.address().port}/`;
await p.goto(url); await p.waitForSelector('body.ready'); await p.click('#playBtn');
await st(() => { const g = brumeval.game; g.gold = 5000; for (const [c, r] of [[4, 3], [3, 3], [4, 4], [3, 4]]) { const t = g.build('archer', c, r); g.upgrade(t); g.upgrade(t); } g.callWave(); for (let i = 0; i < 3000 && g.pendingWaves.length; i++) g.step(.03); });
const before = await st(() => ({ w: brumeval.game.wave, g: brumeval.game.gold, n: brumeval.game.towers.size })); check('vague 1 gagnée', before.w === 1);
await p.reload(); await p.waitForSelector('body.ready'); await p.waitForTimeout(250); check('bouton Reprendre', await p.isVisible('#loadBtn'), await p.textContent('#loadBtn')); await p.click('#loadBtn');
const after = await st(() => ({ w: brumeval.game.wave, g: brumeval.game.gold, n: brumeval.game.towers.size })); check('partie identique après rechargement', JSON.stringify(before) === JSON.stringify(after), JSON.stringify(after)); await p.waitForTimeout(300); await p.screenshot({ path: out + '/s-900.png' });
await st(() => { const g = brumeval.game; g.wave = 20; g.pendingWaves = [20]; g.queue = []; g.enemies = []; g.countdown = null; g.step(.03); }); await p.waitForTimeout(250); check('victoire à la vague 20', await p.isVisible('#endlessBtn'), await p.textContent('#endTitle')); await p.click('#endlessBtn');
await st(() => { const g = brumeval.game; g.callWave(); for (let i = 0; i < 60; i++) g.step(.03); }); check('mode infini, vague 21', await st(() => brumeval.game.wave === 21 && brumeval.game.enemies.length > 0));
await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(400); await p.screenshot({ path: out + '/s-390.png' }); check('rien ne dépasse à 390 px', await st(() => document.documentElement.scrollWidth <= 390));
console.log(errs.length ? 'ERREURS ' + errs.join('\n') : 'aucune erreur'); await b.close(); s.close(); process.exit(ko || errs.length ? 1 : 0);
