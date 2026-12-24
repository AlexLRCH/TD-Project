// Fait jouer des robots pour vérifier l'équilibrage : node test/sim.mjs
import { Game, PATH } from '../js/game.js';
import { COLS, ROWS, TOWERS, LAST_WAVE, cellX, cellZ, waveInfo } from '../js/config.js';

const cover = (c, r, R) => PATH.filter(p => Math.hypot(p[0] - cellX(c), p[1] - cellZ(r)) < R).length;
function spots(g, R, rnd) {
  const s = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (g.isFree(c, r)) s.push([rnd ? Math.random() : cover(c, r, R), c, r]);
  return s.sort((a, b) => b[0] - a[0]);
}
const bots = {
  // Joueur correct : mélange les tours, améliore, quelques mines.
  correct: { order: ['archer', 'archer', 'givre', 'canon', 'mine', 'archer', 'arcane', 'canon', 'mine', 'foudre', 'forge', 'givre', 'arcane', 'foudre', 'canon', 'archer', 'arcane'], up: .5 },
  // Mêmes tours, mais il garde de l'or de côté pour les intérêts jusqu'à la vague 14, puis dépense tout.
  econome: { bank: 25 },
  avare: { bank: 70 },
  archersSeuls: { order: Array(60).fill('archer'), up: .3 },
  canonsSeuls: { order: Array(60).fill('canon'), up: .3 },
  arcanesSeuls: { order: Array(60).fill('arcane'), up: .4 },
  foudreSeule: { order: Array(60).fill('foudre'), up: .4 },
  hasard: { order: null, up: .3, rnd: true },
  sansAmeliorer: { order: ['archer', 'archer', 'givre', 'canon', 'archer', 'arcane', 'canon', 'foudre', 'givre', 'arcane', 'foudre', 'canon', 'archer', 'arcane'], up: 0, loop: true },
};
for (const b of [bots.econome, bots.avare]) Object.assign(b, bots.correct, { bank: b.bank });
function play(bot, diff) {
  const g = new Game(); g.reset(diff); let n = 0, want = null; const ids = Object.keys(TOWERS), log = [];
  const think = () => {
    const purse = () => g.gold - (bot.bank && g.wave <= 14 ? bot.bank * g.wave : 0);
    for (let guard = 0; guard < 50; guard++) {
      const ts = [...g.towers.values()].filter(t => g.upgradeCost(t) !== null);
      if (!want) want = ts.length > 2 && Math.random() < bot.up || (bot.order && n >= bot.order.length && !bot.loop) ? 'up' : 'new';
      if (want === 'up') {
        if (!ts.length) { want = null; if (bot.order && n >= bot.order.length) return; continue; }
        const t = ts.sort((a, b) => g.upgradeCost(a) - g.upgradeCost(b))[0];
        if (purse() < g.upgradeCost(t)) return; g.upgrade(t); want = null; continue;
      }
      const type = bot.order ? bot.order[n % bot.order.length] : ids[Math.random() * ids.length | 0];
      if (purse() < TOWERS[type].cost) return;
      let s = spots(g, (TOWERS[type].range || [2])[0], bot.rnd); if (!s.length) return;
      const k = TOWERS[type].building && type === 'mine' && !bot.rnd ? s.length - 1 : Math.min(s.length - 1, Math.random() * 6 | 0);
      g.build(type, s[k][1], s[k][2]); n++; want = null;
    }
  };
  let T = 0; think(); g.callWave();
  while (g.phase === 'play' && T < 6000) { for (let i = 0; i < 30; i++) g.step(.033); T++; think(); if (g.countdown !== null && log.length < g.wave) log.push(g.lives); }
  return { interest: g.interestTotal, wave: g.wave, phase: g.phase, lives: g.lives, min: Math.round(g.time / 60), log };
}
const only = process.argv[2], N = +process.argv[3] || 12;
for (const diff of only ? [only] : ['facile', 'normal', 'difficile']) {
  console.log('\n' + diff);
  for (const [name, b] of Object.entries(bots)) {
    const r = Array.from({ length: N }, () => play(b, diff));
    const wins = r.filter(x => x.phase === 'won').length, w = r.map(x => x.wave).sort((a, c) => a - c);
    console.log(name.padEnd(14), `victoires ${wins}/${N}`, `vague médiane ${w[N >> 1]} (min ${w[0]})`, `vies fin ${r.filter(x => x.phase === 'won').map(x => x.lives).join(',')}`, `intérêts ~${Math.round(r.reduce((a, x) => a + x.interest, 0) / N)} or`, `~${r[0].min} min`, name === 'correct' ? 'vies ex. ' + r[0].log.join(' ') : '');
  }
}
