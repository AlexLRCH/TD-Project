// Règles du jeu, sans aucun affichage : peut tourner seul (voir test/sim.mjs).
import {
  COLS, ROWS, TOP, WAYPOINTS, DECOR, RESERVED, FLOOR, LANE, TOWER_SCALE, cellX, cellZ, vertX, vertZ, cellKey, cellAt, TOWERS, ENEMIES, DIFFICULTY,
  waveGroups, waveHp, waveBonus, bountyScale, LAST_WAVE, BREAK_TIME, SELL_RATIO, INTEREST, INTEREST_TIME, MAPS, mapOf, maxLevel,
} from './config.js';
import { Duel } from './duel.js';
import { makeField, trace, length, advance, keyAt, ARENA_CELLS, HALL, ZONE, SPAWN, GOAL_Z } from './maze.js';

// ---- Chemin lissé, échantillonné à pas constant ----
const STEP = .05;
export const PATH = (() => {
  const p = WAYPOINTS.map(([x, y]) => [vertX(x), vertZ(y)]), raw = [p[0]], R = .95;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const s = [b[0] - (b[0] - a[0]) / la * R, b[1] - (b[1] - a[1]) / la * R];
    const e = [b[0] + (c[0] - b[0]) / lc * R, b[1] + (c[1] - b[1]) / lc * R];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, u = 1 - t;
      raw.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]);
    }
  }
  raw.push(p[p.length - 1]);
  const pts = []; let carry = 0;
  for (let i = 1; i < raw.length; i++) {
    const [a, b] = [raw[i - 1], raw[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) continue;
    for (; carry <= l; carry += STEP) pts.push([a[0] + (b[0] - a[0]) * carry / l, a[1] + (b[1] - a[1]) * carry / l]);
    carry -= l;
  }
  return pts;
})();
export const PATH_LEN = (PATH.length - 1) * STEP;
export const EMERGE = .5;              // labyrinthe : secondes pour sortir du portail

// Position sur le chemin à la distance d, décalée de `lane` sur le côté.
export function pathAt(d, lane, out) {
  const f = Math.max(0, Math.min(PATH.length - 1.001, d / STEP)), i = f | 0, k = f - i, a = PATH[i], b = PATH[i + 1];
  const p = PATH[Math.max(0, i - 3)], q = PATH[Math.min(PATH.length - 1, i + 4)];
  let tx = q[0] - p[0], tz = q[1] - p[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
  out.x = a[0] + (b[0] - a[0]) * k - tz * lane; out.z = a[1] + (b[1] - a[1]) * k + tx * lane;
  out.tx = tx; out.tz = tz;
  return out;
}

// ---- Carte ----
export const PATH_CELLS = new Set();
const dig = (x0, x1, y0, y1) => { for (let c = x0; c < x1; c++) for (let r = y0; r < y1; r++) PATH_CELLS.add(cellKey(c, r)); };
WAYPOINTS.forEach(([x, y], i) => {
  if (i && i < WAYPOINTS.length - 1) dig(x - 1, x + 1, y - 1, y + 1);
  if (i) { const [u, v] = WAYPOINTS[i - 1]; if (y === v) dig(Math.min(x, u), Math.max(x, u), y - 1, y + 1); else dig(x - 1, x + 1, Math.min(y, v), Math.max(y, v)); }
});
export const BLOCKED = new Set([...DECOR.tree, ...DECOR.rock, ...RESERVED].map(([c, r]) => cellKey(c, r)));
// Par mode : cases creusées, et cases où l'on peut construire.
const grid = Array.from({ length: COLS * (ROWS - TOP) }, (_, k) => k);
export const LAND = {
  classique: { low: PATH_CELLS, build: new Set(grid.filter(k => cellAt(k)[1] >= 0 && !PATH_CELLS.has(k) && !BLOCKED.has(k))) },
  labyrinthe: { low: ARENA_CELLS, build: new Set(grid.filter(k => ARENA_CELLS.has(k) && !HALL.has(k) && !ZONE.has(k))) },
};
LAND.duel = LAND.labyrinthe;

// Une sauvegarde faite sur l'ancienne carte garde son avancée ; les tours, qui n'ont plus leur place, sont remboursées.
export function migrate(s) {
  if (!s || s.v === MAPS[mapOf(s.map)].v) return s;
  const { v, defs } = MAPS[mapOf(s.map)]; let gold = s.gold;
  for (const [type, , , level] of s.towers || []) if (defs[type]) { gold += defs[type].cost; for (let i = 1; i < level; i++) gold += defs[type].up[i - 1]; }
  return { ...s, v, gold, towers: [] };
}

export class Game {
  constructor() { this.listeners = []; this.reset('normal'); this.phase = 'menu'; }
  on(f) { this.listeners.push(f); }
  emit(type, d) { for (const f of this.listeners) f(type, d); }

  reset(difficulty, mapId = 'classique') {
    const D = DIFFICULTY[difficulty], map = MAPS[mapId];
    Object.assign(this, {
      mapId, map, land: LAND[mapId], field: null, route: null, version: 0, peek: null,
      difficulty, gold: D.gold + map.gold, lives: D.lives, maxLives: D.lives, wave: 0, phase: 'play', endless: false,
      countdown: null, queue: [], pendingWaves: [], enemies: [], shots: [], towers: new Map(), time: 0, speed: 1, paused: false,
      kills: 0, nextId: 1, interestIn: INTEREST_TIME, interestTotal: 0, interestLast: { gain: 0, at: -99 },
    });
    this.duel = map.duel && !this.guest ? new Duel(this) : null;
    this.reroute(); this.emit('reset', {});
  }

  // ---- Construction ----
  inGrid(c, r) { return c >= 0 && r >= this.map.top && c < COLS && r < ROWS; }
  isFree(c, r) {
    const k = cellKey(c, r);
    return this.inGrid(c, r) && this.land.build.has(k) && !this.towers.has(k);
  }
  // Une « brique » de niveau 1 peut être remplacée par une autre tour : on ne paie que la différence.
  replaces(type, c, r) { const t = this.towerAt(c, r); return !!t?.def.brick && t.level === 1 && type !== t.type; }
  priceAt(type, c, r) { return this.map.defs[type].cost - (this.replaces(type, c, r) ? this.towerAt(c, r).def.cost : 0); }
  // Raison pour laquelle on ne peut pas construire ici, ou null.
  refusal(type, c, r) {
    if (!this.map.defs[type]) return 'type';
    const swap = this.replaces(type, c, r);
    if (!swap && !this.isFree(c, r)) return 'cell';
    if (this.map.maze && !swap) { const p = this.preview(c, r); if (p.busy()) return 'monster'; if (!p.ok()) return 'block'; }
    return this.gold < this.priceAt(type, c, r) ? 'gold' : null;
  }
  keyOf(t) { return cellKey(t.c, t.r); }
  towerAt(c, r) { return this.inGrid(c, r) ? this.towers.get(cellKey(c, r)) : undefined; }

  addTower(type, c, r, level = 1) {
    const def = this.map.defs[type];
    const t = { id: this.nextId++, type, def, c, r, x: cellX(c), y: this.map.base, z: cellZ(r), level, cd: 0, yaw: 0, spent: def.cost, buff: 0, born: this.time, recoil: 0, kills: 0 };
    for (let i = 1; i < level; i++) t.spent += def.up[i - 1];
    this.towers.set(cellKey(c, r), t); this.refreshAuras(); this.reroute();
    return t;
  }
  build(type, c, r) {
    if (this.phase !== 'play') return null;
    const why = this.refusal(type, c, r);
    if (why) { this.emit('deny', { why }); return null; }
    this.gold -= this.priceAt(type, c, r); this.towers.delete(cellKey(c, r));
    const t = this.addTower(type, c, r);
    this.emit('build', t); return t;
  }
  upgradeCost(t) { return t.level < maxLevel(t.def) ? t.def.up[t.level - 1] : null; }
  upgrade(t) {
    const cost = this.upgradeCost(t);
    if (this.phase !== 'play' || cost === null) return false;
    if (this.gold < cost) { this.emit('deny', { why: 'gold' }); return false; }
    this.gold -= cost; t.spent += cost; t.level++; t.born = this.time; this.refreshAuras();
    this.emit('upgrade', t); return true;
  }
  sellValue(t) { return Math.floor(t.spent * SELL_RATIO); }
  // Labyrinthe : pas de vente pendant une vague, sinon on ferait tourner les monstres en rond en ouvrant et fermant des passages.
  canSell() { return this.phase === 'play' && !(this.map.maze && (this.pendingWaves.length || this.enemies.length || this.queue.length)); }
  sell(t) {
    if (!this.canSell()) { this.emit('deny', { why: 'sell' }); return false; }
    if (!this.towers.delete(cellKey(t.c, t.r))) return false;
    this.gold += this.sellValue(t); this.refreshAuras(); this.reroute(); this.emit('sell', t); return true;
  }

  // ---- Labyrinthe : trajet des monstres ----
  reroute() {
    this.version++; this.peek = null; if (!this.map.maze) return;
    this.field = makeField(this.towers); this.route = this.routeOf(this.field);
    for (const e of this.enemies) if (!e.def.fly) this.lead(e);
  }
  routeOf(field) { const pts = trace(field, ...SPAWN); return pts && { pts: [SPAWN, ...pts], len: length(...SPAWN, pts) }; }
  lead(e) { e.path = trace(this.field, e.x, e.z, e.ox, e.oz); e.i = 0; e.rest = length(e.x, e.z, e.path); }
  // Ce que deviendrait le trajet avec une construction en (c, r). Gardé en mémoire tant que rien ne change.
  preview(c, r) {
    const k = cellKey(c, r); if (this.peek?.k === k) return this.peek;
    const field = makeField(this.towers, k), walkers = () => this.enemies.filter(e => !e.dead && !e.def.fly);
    return this.peek = {
      k, route: this.routeOf(field),
      busy: () => walkers().some(e => Math.abs(e.x - cellX(c)) < .62 && Math.abs(e.z - cellZ(r)) < .62),
      ok() { return !!this.route && walkers().every(e => field.dist[keyAt(e.x, e.z)] < Infinity); },
    };
  }
  refreshAuras() {
    for (const t of this.towers.values()) t.buff = 0;
    for (const f of this.towers.values()) if (f.def.aura) {
      for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
        const t = this.towerAt(f.c + dc, f.r + dr);
        if (t && t.def.dmg) t.buff = Math.max(t.buff, f.def.aura[f.level - 1]);   // une seule forge compte, la meilleure
      }
    }
  }
  damageOf(t, level = t.level) { return t.def.dmg[level - 1] * (1 + t.buff); }

  // ---- Vagues ----
  canCallWave() { return this.phase === 'play' && !this.map.duel && !this.queue.length && (this.endless || this.wave < LAST_WAVE); }
  callWave() {
    if (!this.canCallWave()) return false;
    if (this.countdown > 1) { const b = Math.floor(this.countdown); this.gold += b; this.emit('early', { bonus: b }); }
    this.countdown = null; this.wave++; this.pendingWaves.push(this.wave);
    let t = .4;
    for (const [type, count, gap] of waveGroups(this.wave)) {
      for (let i = 0; i < count; i++) { this.queue.push({ at: this.time + t, type, wave: this.wave }); t += gap; }
      t += 1.2;
    }
    this.emit('wave', { n: this.wave }); return true;
  }
  // Certains modes commencent plus doucement et finissent plus fort.
  toughness(wave) { const { hp, hpEnd } = this.map; return hp + (hpEnd - hp) * Math.min(1, Math.max(0, wave - 4) / (LAST_WAVE - 4)); }
  spawn({ type, wave, hp: fixed, bounty }) {
    const def = ENEMIES[type], hp = fixed ?? waveHp(wave) * def.hp * DIFFICULTY[this.difficulty].hp * (def.fly ? this.map.fly : this.toughness(wave));
    const e = {
      id: this.nextId++, type, def, hp, max: hp, d: 0, lane: def.boss ? 0 : (Math.random() - .5) * LANE, x: 0, z: 0, tx: 1, tz: 0,
      slow: 0, slowUntil: 0, flash: 0, healT: Math.random() * 2, dead: false, bounty: bounty ?? Math.max(1, Math.round(def.bounty * bountyScale(wave))),
      y: FLOOR + (def.fly || 0), phase: Math.random() * 6,
    };
    if (this.map.maze) { Object.assign(e, { ox: def.boss ? 0 : (Math.random() - .5) * .34, oz: def.boss ? 0 : (Math.random() - .5) * .34 }); if (def.fly) e.y += .45; this.emerge(e); } else pathAt(0, e.lane, e);
    this.enemies.push(e); this.emit('spawn', e);
  }
  // Labyrinthe : le monstre sort du portail, la première fois ou après avoir atteint la zone.
  emerge(e) {
    const a = Math.random() * 6.28, q = e.def.boss ? 0 : Math.sqrt(Math.random()) * .55;
    Object.assign(e, { x: SPAWN[0] + Math.cos(a) * q, z: SPAWN[1] + Math.sin(a) * q, tx: 0, tz: -1, slowUntil: 0, born: this.time });
    if (e.def.fly) { e.path = [[e.x * 3, GOAL_Z]]; e.i = 0; e.rest = length(e.x, e.z, e.path); } else this.lead(e);      // les volants vont tout droit
    e.d = -e.rest;
  }
  // Un monstre est arrivé. Classique : il disparaît. Labyrinthe : il coûte une vie, puis repart du portail avec les blessures qu'il a déjà.
  arrive(e) {
    e.dead = !this.map.maze; this.lives = Math.max(0, this.lives - (this.map.maze ? 1 : e.def.lives)); this.emit('leak', e);
    if (!this.lives) { this.phase = 'lost'; this.emit('lost', {}); return; }
    if (e.dead) return;
    for (const s of this.shots) if (s.target === e) s.target = { def: e.def, dead: true };      // les tirs en vol finissent leur course ici, sans le suivre
    this.emerge(e); this.emit('respawn', e);
  }

  // ---- Boucle ----
  update(dt) {
    if (this.phase !== 'play' || this.paused) return;
    dt = Math.min(dt, .1) * this.speed;
    while (dt > 1e-6 && this.phase === 'play') { const s = Math.min(dt, .034); this.step(s); dt -= s; }
  }
  step(dt) {
    this.time += dt;
    while (this.queue.length && this.queue[0].at <= this.time) this.spawn(this.queue.shift());

    for (const e of this.enemies) {
      const slowed = this.time < e.slowUntil ? e.slow : 0;
      const v = e.def.speed * (1 - slowed);
      e.phase += v * dt * 9; e.flash = Math.max(0, e.flash - dt * 6);
      if (this.map.maze) { advance(e, v * dt, Math.min(1, dt * 9)); e.d = -e.rest; } else { e.d += v * dt; pathAt(e.d, e.lane, e); }
      if (e.def.heal && (e.healT -= dt) <= 0) {
        e.healT = 2; let any = false;
        for (const o of this.enemies) if (o !== e && !o.dead && o.hp < o.max && Math.hypot(o.x - e.x, o.z - e.z) < 1.7) { o.hp = Math.min(o.max, o.hp + o.max * e.def.heal); any = true; }
        if (any) this.emit('heal', e);
      }
      if (this.map.maze ? e.rest <= .01 : e.d >= PATH_LEN) { this.arrive(e); if (this.phase === 'lost') return; }
    }
    for (const t of this.towers.values()) if (t.def.dmg) this.tickTower(t, dt);
    for (const s of this.shots) this.tickShot(s, dt);
    if (this.shots.some(s => s.done)) this.shots = this.shots.filter(s => !s.done);
    if (this.enemies.some(e => e.dead)) this.enemies = this.enemies.filter(e => !e.dead);

    if (this.pendingWaves.length && !this.queue.length && !this.enemies.length) this.clearWaves();
    if (this.phase === 'play' && this.wave) this.tickInterest(dt);
    if (this.countdown !== null && (this.countdown -= dt) <= 0) this.callWave();
    if (this.duel && this.phase === 'play') this.duel.tick(dt);
  }
  // Intérêts : rien avant la première vague, sinon il suffirait d'attendre pour s'enrichir.
  interestGain() { return Math.floor(this.gold * INTEREST); }
  tickInterest(dt) {
    if ((this.interestIn -= dt) > 0) return;
    const gain = this.interestGain(); this.interestIn += INTEREST_TIME;
    if (!gain) return;
    this.gold += gain; this.interestTotal += gain; this.interestLast = { gain, at: this.time }; this.emit('interest', { gain });
  }
  clearWaves() {
    let bonus = 0, income = 0;
    for (const n of this.pendingWaves) {
      bonus += waveBonus(n);
      for (const t of this.towers.values()) if (t.def.income) { income += t.def.income[t.level - 1]; this.emit('income', t); }
    }
    this.pendingWaves = []; this.gold += bonus + income;
    this.emit('clear', { n: this.wave, bonus, income });
    if (this.wave >= LAST_WAVE && !this.endless) { this.phase = 'won'; this.emit('won', {}); }
    else this.countdown = BREAK_TIME;
  }
  continueEndless() { this.endless = true; this.phase = 'play'; this.countdown = BREAK_TIME; }

  tickTower(t, dt) {
    t.cd -= dt; t.recoil = Math.max(0, t.recoil - dt * 5);
    const d = t.def, i = t.level - 1, r2 = d.range[i] ** 2;
    let best = null;
    for (const e of this.enemies) {
      if (e.dead || this.time < e.born + EMERGE || (e.def.fly ? !d.air : !d.ground)) continue;      // pas de tir sur un monstre encore dans le portail
      const q = (e.x - t.x) ** 2 + (e.z - t.z) ** 2;
      if (q > r2) continue;
      // Le givre préfère les monstres pas encore ralentis ; les autres visent le plus avancé.
      const score = e.d - (d.slow && this.time < e.slowUntil - .3 ? 100 : 0);
      if (!best || score > best.s) best = { e, s: score };
    }
    if (!best) return;
    const e = best.e, want = Math.atan2(e.x - t.x, e.z - t.z);
    let da = want - t.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); t.yaw += da * Math.min(1, dt * 12);
    if (t.cd > 0) return;
    t.cd = d.rate[i]; t.recoil = 1;
    const y = t.y + d.h[i] * TOWER_SCALE, dmg = this.damageOf(t);
    if (d.attack === 'arrow' || d.attack === 'frost') {
      this.shots.push({ kind: d.attack, x: t.x, y, z: t.z, target: e, lx: e.x, ly: e.y + .3, lz: e.z, v: d.attack === 'arrow' ? 12 : 8, dmg, t, i, age: 0 });
    } else if (d.attack === 'ball') {
      const time = Math.max(.28, Math.sqrt(best.e ? (e.x - t.x) ** 2 + (e.z - t.z) ** 2 : 1) / 6.5);
      const ahead = e.def.speed * (1 - (this.time < e.slowUntil ? e.slow : 0)) * time, p = this.map.maze ? advance({ ...e }, ahead) : pathAt(e.d + ahead, e.lane, {});
      this.shots.push({ kind: 'ball', x: t.x, y, z: t.z, sx: t.x, sy: y, sz: t.z, lx: p.x, ly: FLOOR, lz: p.z, time, dmg, t, i, age: 0 });
    } else if (d.attack === 'beam') {
      this.emit('beam', { t, x: t.x, y: y, z: t.z, e }); this.hit(e, dmg, d.dtype, t);
    } else if (d.attack === 'chain') {
      const pts = [{ x: t.x, y, z: t.z }], seen = new Set(); let cur = e, k = dmg;
      for (let n = 0; cur && n < d.chain[i]; n++) {
        seen.add(cur); pts.push({ x: cur.x, y: cur.y + .3, z: cur.z }); const from = cur;
        this.hit(cur, k, d.dtype, t); k *= .82; cur = null; let bd = 1.7 ** 2;
        for (const o of this.enemies) if (!o.dead && !seen.has(o)) { const q = (o.x - from.x) ** 2 + (o.z - from.z) ** 2; if (q < bd) { bd = q; cur = o; } }
      }
      this.emit('chain', { t, pts });
    }
    this.emit('shoot', t);
  }

  tickShot(s, dt) {
    s.age += dt;
    if (s.kind === 'ball') {
      const k = Math.min(1, s.age / s.time);
      s.x = s.sx + (s.lx - s.sx) * k; s.z = s.sz + (s.lz - s.sz) * k; s.y = s.sy + (s.ly - s.sy) * k + Math.sin(k * Math.PI) * .9;
      if (k >= 1) {
        s.done = true; const R = s.t.def.splash[s.i];
        this.emit('boom', { x: s.lx, z: s.lz, r: R });
        for (const e of this.enemies) if (!e.dead && !e.def.fly) { const q = Math.hypot(e.x - s.lx, e.z - s.lz); if (q < R + .15) this.hit(e, s.dmg * (1 - .4 * Math.min(1, q / R)), 'phys', s.t); }
      }
      return;
    }
    const e = s.target;
    if (!e.dead) { s.lx = e.x; s.ly = e.y + .3 * e.def.size; s.lz = e.z; }
    const dx = s.lx - s.x, dy = s.ly - s.y, dz = s.lz - s.z, l = Math.hypot(dx, dy, dz), m = s.v * dt;
    s.dx = dx; s.dy = dy; s.dz = dz;
    if (l > m) { s.x += dx / l * m; s.y += dy / l * m; s.z += dz / l * m; return; }
    s.done = true;
    if (s.kind === 'arrow') { if (!e.dead) this.hit(e, s.dmg, 'phys', s.t); return; }
    const d = s.t.def, R = d.splash[s.i];
    this.emit('frost', { x: s.lx, y: s.ly, z: s.lz, r: R });
    for (const o of this.enemies) if (!o.dead && !!o.def.fly === !!e.def.fly && Math.hypot(o.x - s.lx, o.z - s.lz) < R + .1) {
      const amt = d.slow[s.i] * (o.def.boss ? .5 : 1);
      if (this.time >= o.slowUntil || amt >= o.slow) o.slow = amt;
      o.slowUntil = this.time + d.slowTime[s.i];
      this.hit(o, s.dmg, 'magic', s.t);
    }
  }
  hit(e, dmg, dtype, t) {
    if (e.dead) return;
    e.hp -= dmg * (1 - ((dtype === 'phys' ? e.def.armor : e.def.mr) || 0)); e.flash = 1;
    if (e.hp <= 0) { e.dead = true; this.gold += e.bounty; this.kills++; if (t) t.kills++; this.emit('kill', e); }
  }

  // ---- Sauvegarde (entre deux vagues) ----
  serialize() {
    return {
      v: this.map.v, map: this.mapId, difficulty: this.difficulty, gold: this.gold, lives: this.lives, wave: this.wave, endless: this.endless, kills: this.kills, interestIn: this.interestIn, interestTotal: this.interestTotal,
      towers: [...this.towers.values()].map(t => [t.type, t.c, t.r, t.level]),
    };
  }
  load(s) {
    this.reset(DIFFICULTY[s.difficulty] ? s.difficulty : 'normal', mapOf(s.map));
    Object.assign(this, { gold: s.gold, lives: s.lives, wave: s.wave, endless: s.endless, kills: s.kills || 0, interestIn: s.interestIn > 0 ? s.interestIn : INTEREST_TIME, interestTotal: s.interestTotal || 0 });
    for (const [type, c, r, level] of s.towers) if (TOWERS[type] && this.isFree(c, r)) this.addTower(type, c, r, level);
    this.countdown = s.wave ? BREAK_TIME : null;
  }
}
