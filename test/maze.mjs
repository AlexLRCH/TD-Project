// Mode labyrinthe : solidité du trajet, puis équilibrage par des robots. node test/maze.mjs [facile|normal|difficile] [parties]
import { Game, LAND } from '../js/game.js';
import { COLS, MAPS, TOWER_IDS, cellX, cellZ } from '../js/config.js';
import { standing } from '../js/maze.js';
const TOWERS = MAPS.labyrinthe.defs; let ko = 0; const check = (n, v, x = '') => { if (!v) ko++; console.log(v ? 'ok ' : 'KO ', n, x); };
const spots = [...LAND.labyrinthe.build].map(k => [k % COLS, k / COLS | 0]), pick = a => a[Math.random() * a.length | 0];

// ---- Solidité ----
if (process.argv[4] !== 'robots') {
{
  const g = new Game(); g.reset('normal', 'labyrinthe'); const l0 = g.route.len; g.gold = 1e9;
  for (let c = 1; c <= 13; c++) g.build('archer', c, 9); const l1 = g.route.len; check('un mur d’archers allonge le trajet', l1 > l0 + 6, `${l0.toFixed(1)} → ${l1.toFixed(1)}`);
  let why = ''; const f = (t, d) => { if (t === 'deny') why = d.why; }; g.on(f); const n = g.towers.size; g.build('archer', 14, 9); check('boucher le passage est refusé', why === 'block' && g.towers.size === n, why);
  why = ''; g.build('archer', 13, 3); check('la porte reste libre', why === 'cell'); const gold = g.gold; g.build('canon', 5, 9); check('une tour remplace un archer, au prix de la différence', g.towerAt(5, 9).type === 'canon' && gold - g.gold === 15 && g.route.len === l1); why = ''; g.build('givre', 5, 9); check('mais pas les autres tours', why === 'cell');
  g.callWave(); why = ''; g.sell(g.towerAt(5, 9)); check('pas de vente pendant une vague', why === 'sell' && !!g.towerAt(5, 9));
}
{
  // Constructions au hasard en pleine vague, monstres increvables : personne ne doit traverser une tour, rester coincé ou se perdre.
  let through = 0, stuck = 0, built = 0, denied = 0, leaks = 0, spawned = 0, lost = 0;
  for (let run = 0; run < 25; run++) {
    const g = new Game(); g.reset('facile', 'labyrinthe'); g.gold = 1e9; g.lives = 1e9; g.on((t, d) => { if (t === 'deny' && d.why === 'block') denied++; if (t === 'leak') leaks++; if (t === 'spawn') { spawned++; d.hp = d.max = 1e15; } });
    for (const e of [1, 2, 3, 4, 5, 6]) { g.wave = e - 1; g.callWave(); for (const q of g.queue) q.at = g.time + Math.random() * 25; g.queue.sort((a, b) => a.at - b.at);
      for (let i = 0; i < 6000 && g.pendingWaves.length; i++) {
        if (i < 900 && Math.random() < .12 && g.towers.size < 95) { const [c, r] = pick(spots); if (g.build('archer', c, r)) built++; }
        g.step(.033); g.countdown = null;
        for (const e of g.enemies) if (!e.def.fly) { if (g.towers.has(standing(e.x, e.z))) through++; if (!Number.isFinite(e.rest) || !e.path) lost++; }
      }
      if (g.enemies.length) stuck++; g.enemies = []; g.pendingWaves = []; g.queue = [];
    }
  }
  check('aucun monstre dans une tour', !through, through); check('aucun monstre coincé ou perdu', !stuck && !lost, `${stuck} ${lost}`); check('tous arrivent à la porte', leaks === spawned, `${leaks}/${spawned}, ${built} murs posés, ${denied} blocages refusés`);
}
{
  const g = new Game(); g.reset('normal', 'labyrinthe'); g.gold = 1e9; for (const [c, r] of spots) if (Math.random() < .5) g.build(pick(TOWER_IDS), c, r); g.wave = 3; const s = JSON.parse(JSON.stringify(g.serialize())), h = new Game(); h.load(s); check('sauvegarde : même labyrinthe', h.mapId === 'labyrinthe' && h.towers.size === g.towers.size && Math.abs(h.route.len - g.route.len) < 1e-6);
  const t = performance.now(); for (let i = 0; i < 300; i++) { g.peek = null; g.preview(...pick(spots)); } check('aperçu rapide', true, ((performance.now() - t) / 300).toFixed(2) + ' ms');
}

}

// ---- Équilibrage ----
const row = (r, a, b) => { const o = []; for (let c = a; a < b ? c <= b : c >= b; c += Math.sign(b - a)) o.push([c, r]); return o; };
const SNAKE = [...row(9, 1, 13), ...row(7, 14, 2), ...row(5, 1, 13)], SHORT = [...row(8, 1, 13), ...row(5, 14, 2)];
const MIX = ['archer', 'archer', 'canon', 'givre', 'archer', 'canon', 'arcane', 'foudre', 'forge', 'canon', 'givre', 'arcane', 'foudre', 'archer', 'canon', 'arcane'];
const bots = {
  serpent: { plan: SNAKE, mix: MIX, up: .5 }, deuxCouloirs: { plan: SHORT, mix: MIX, up: .5 },
  sansLabyrinthe: { plan: null, mix: MIX, up: .5 }, serpentArchers: { plan: SNAKE, mix: ['archer'], up: .4 }, serpentCanons: { plan: SNAKE, mix: ['canon'], up: .4 }, hasard: { plan: null, mix: TOWER_IDS, up: .3, rnd: true },
};
function play(bot, diff) {
  const g = new Game(); g.reset(diff, 'labyrinthe'); let n = 0, want = null, wall = 0; const log = [];
  const near = (c, r) => g.route.pts.reduce((m, p) => Math.min(m, Math.hypot(p[0] - cellX(c), p[1] - cellZ(r))), 9);
  const site = type => {
    if (bot.rnd) return pick(spots.filter(([c, r]) => !g.refusal(type, c, r)));
    // Dans les murs déjà posés, au milieu de l'arène ; sinon au bord du trajet.
    const R = TOWERS[type].range?.[0] || 1.5, path = []; for (let i = 1; i < g.route.pts.length; i++) { const [a, b] = [g.route.pts[i - 1], g.route.pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < l; t += .5) path.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]); }
    const pool = spots.filter(([c, r]) => bot.plan ? g.towerAt(c, r)?.def.brick && g.towerAt(c, r).level === 1 || bot.plan.some(p => p[0] === c && p[1] === r) && g.isFree(c, r) : g.isFree(c, r) && !(r % 2));
    const s = pool.filter(([c, r]) => !g.refusal(type, c, r)).map(([c, r]) => [path.filter(p => Math.hypot(p[0] - cellX(c), p[1] - cellZ(r)) < R).length * (.85 + Math.random() * .3), c, r]).sort((a, b) => b[0] - a[0])[0]; return s && [s[1], s[2]];
  };
  const think = () => {
    for (let guard = 0; guard < 60; guard++) {
      // Alterne : quelques murs du plan, puis une tour, puis des améliorations.
      const todo = bot.plan ? bot.plan.filter(([c, r]) => g.isFree(c, r)) : [];
      if (!want) want = todo.length && (wall < 13 || n >= Math.min(9, wall / 5)) ? 'wall' : [...g.towers.values()].filter(t => g.upgradeCost(t) !== null).length > 2 && Math.random() < bot.up ? 'up' : 'new';
      if (want === 'wall') { if (g.gold < 15) return; const [c, r] = todo[0]; if (!g.build('archer', c, r)) { if (g.enemies.length) return; bot.plan = bot.plan.filter(p => p !== todo[0]); } wall++; want = null; continue; }
      if (want === 'up') { const t = [...g.towers.values()].filter(t => g.upgradeCost(t) !== null).sort((a, b) => g.upgradeCost(a) - g.upgradeCost(b))[0]; if (!t) { want = null; return; } if (g.gold < g.upgradeCost(t)) return; g.upgrade(t); want = null; continue; }
      const type = bot.rnd ? pick(bot.mix) : bot.mix[n % bot.mix.length]; if (g.gold < TOWERS[type].cost) return; const s = site(type); if (!s) { want = 'up'; n++; continue; } g.build(type, ...s); n++; want = null;
    }
  };
  let T = 0; think(); g.callWave(); while (g.phase === 'play' && T < 6000) { for (let i = 0; i < 30; i++) g.step(.033); T++; think(); if (g.countdown !== null && log.length < g.wave) log.push(g.lives); }
  return { wave: g.wave, phase: g.phase, lives: g.lives, min: Math.round(g.time / 60), log, len: g.route.len };
}
const only = process.argv[2], N = +process.argv[3] || 4;
if (only !== 'solidite') for (const diff of only ? [only] : ['facile', 'normal', 'difficile']) {
  console.log('\n' + diff); for (const [name, b] of Object.entries(bots)) { const r = Array.from({ length: N }, () => play({ ...b }, diff)), w = r.map(x => x.wave).sort((a, c) => a - c); console.log(name.padEnd(15), `victoires ${r.filter(x => x.phase === 'won').length}/${N}`, `vague médiane ${w[N >> 1]} (min ${w[0]})`, `trajet ${r[0].len.toFixed(0)}`, `~${r[0].min} min`, 'vies ' + r[0].log.join(' ')); }
}
process.exit(ko ? 1 : 0);
