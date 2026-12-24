// Vérifie la version écran : node test/screen.mjs <dossier des captures>
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire('/opt/node-tools/node_modules/'); const { chromium } = require('playwright');
export const root = path.resolve(import.meta.dirname, '..'), out = process.argv[2] || '.';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
export const serve = () => new Promise(r => { const s = http.createServer((q, a) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); }).listen(0, () => r(s)); });
export const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (process.argv[1].endsWith('screen.mjs')) {
  const s = await serve(), b = await launch(), p = await b.newPage({ viewport: { width: 1280, height: 760 } }), errs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text().slice(0, 600)); }); p.on('pageerror', e => errs.push('PAGE ' + e.message + '\n' + (e.stack || '').slice(0, 500)));
  await p.goto(`http://localhost:${s.address().port}/`); await p.waitForSelector('body.ready', { timeout: 30000 }).catch(() => errs.push('pas prêt')); await p.waitForTimeout(1500); await p.screenshot({ path: out + '/1-titre.png' });
  if (await p.evaluate(() => !!window.brumeval)) {
    await p.click('#playBtn'); await p.waitForTimeout(300);
    // Un village de démonstration, pour voir tous les modèles.
    await p.evaluate(() => { const g = brumeval.game; g.gold = 99999; const T = ['archer', 'canon', 'givre', 'arcane', 'foudre', 'mine', 'forge']; const at = [[1, 3], [3, 3], [1, 4], [4, 3], [4, 4], [6, 4], [6, 3], [3, 6], [3, 7], [5, 7], [4, 8], [6, 8], [7, 8], [7, 6], [7, 5], [9, 4], [10, 4], [11, 4], [12, 4], [12, 5], [12, 6], [9, 6], [10, 7], [10, 8], [12, 8], [12, 9], [9, 2], [11, 2]]; at.forEach(([c, r], i) => { const t = g.build(T[i % 7], c, r); for (let k = 0; t && k < (i / 7 | 0); k++) g.upgrade(t); }); g.speed = 1; });
    await p.click('#waveBtn'); await p.evaluate(() => { const g = brumeval.game; ['gobelin', 'loup', 'brute', 'gargouille', 'chaman', 'golem', 'colosse', 'dragon'].forEach((type, i) => { g.spawn({ type, wave: 14 }); const e = g.enemies.at(-1); e.d = 5 + i * 3.6; }); });
    await p.waitForTimeout(1800); await p.mouse.move(700, 330); await p.waitForTimeout(300); await p.screenshot({ path: out + '/2-jeu.png' });
    await p.evaluate(() => { const g = brumeval.game; brumeval.ui.selected = [...g.towers.values()].at(-6); brumeval.ui.placing = null; }); await p.waitForTimeout(400); await p.screenshot({ path: out + '/3-tour.png' });
    console.log(await p.evaluate(() => ({ appels: brumeval.renderer.info.render.calls, triangles: brumeval.renderer.info.render.triangles, programmes: brumeval.renderer.info.programs.length })));
  }
  console.log(errs.length ? errs.slice(0, 8).join('\n---\n') : 'aucune erreur'); await b.close(); s.close();
}
