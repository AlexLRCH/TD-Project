// Gros plans : node test/close.mjs <dossier>
import { serve, launch } from './screen.mjs';
const out = process.argv[2] || '.', s = await serve(), b = await launch(), p = await b.newPage({ viewport: { width: 1100, height: 700 } }), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message));
await p.goto(`http://localhost:${s.address().port}/`); await p.waitForSelector('body.ready'); await p.click('#playBtn');
const look = (x, y, z, a, h, c) => p.evaluate(v => { const [x, y, z, a, h, c] = v, o = brumeval, cam = o.renderer.xr, k = o.controls; k.minDistance = 1; k.target.set(a, h, c); k.object.position.set(x, y, z); }, [x, y, z, a, h, c]);
await p.evaluate(() => { const g = brumeval.game; g.gold = 9999; [['archer', 4, 8], ['canon', 3, 8], ['givre', 2, 8], ['archer', 4, 7], ['arcane', 7, 9]].forEach(([t, c, r], i) => { const w = g.build(t, c, r); if (i < 3) g.upgrade(w); }); g.wave = 1; g.pendingWaves = [1];
  ['gobelin', 'loup', 'brute', 'gargouille', 'chaman', 'golem', 'gobelin', 'loup'].forEach((type, i) => { g.spawn({ type, wave: 1 }); g.enemies.at(-1).d = 1 + i * .75; }); });
await look(-3.4, 3.4, 8.6, -4.6, -.6, 3.6); await p.waitForTimeout(700); await p.evaluate(() => { const g = brumeval.game; for (const e of [...g.enemies]) g.hit(e, 1e6, 'phys', null); }); await p.waitForTimeout(900); await p.screenshot({ path: out + '/c-corps.png' });
await p.evaluate(() => { brumeval.game.speed = 3; brumeval.game.countdown = 99; }); await p.waitForTimeout(1900); await p.evaluate(() => { brumeval.game.speed = 1; }); await p.waitForTimeout(200); await p.screenshot({ path: out + '/c-traces.png' });
await look(5.6, 3.2, 2.6, 6, .2, -3); await p.waitForTimeout(400); await p.screenshot({ path: out + '/c-porte.png' }); console.log(errs.join('\n') || 'aucune erreur'); await b.close(); s.close();
