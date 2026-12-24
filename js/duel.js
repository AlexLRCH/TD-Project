// Mode duel : deux arènes, un revenu par minute, et des monstres qu'on paie pour les envoyer chez l'adversaire. Sans aucun affichage.
import { DUEL, SENDS, SEND_IDS, ENEMIES, waveHp, cellX, cellZ } from './config.js';

export class Duel {
  // `me` : la partie du joueur. L'adversaire joue une seconde partie, avec les mêmes règles, le même or et les mêmes vies.
  constructor(me) {
    const foe = new me.constructor(); foe.guest = true; foe.reset(me.difficulty, me.mapId);
    Object.assign(this, { me, foe, time: 0, rank: 0, open: false, payIn: DUEL.every, brain: new Brain(this, foe, me, SKILLS[me.difficulty]) });
    for (const g of [me, foe]) Object.assign(g, { income: DUEL.income, sent: 0, paidAt: -99 });
  }
  // Ce que touche vraiment `g` à chaque versement : la difficulté joue sur la bourse de l'adversaire.
  pay(g) { return Math.round(g.income * (g === this.foe ? this.brain.skill.purse : 1)); }
  other(g) { return g === this.me ? this.foe : this.me; }
  tick(dt) {
    const { me, foe } = this; this.time += dt; foe.step(dt);
    if (foe.phase === 'lost') { me.phase = 'won'; me.emit('won', {}); return; }
    if ((this.payIn -= dt) <= 0) { this.payIn += DUEL.every; for (const g of [me, foe]) { const gain = this.pay(g); g.gold += gain; g.paidAt = g.time; g.emit('pay', { gain }); } if (this.rank >= DUEL.storm) this.storm(); }
    if (!this.open && this.time >= DUEL.prep) { this.open = true; me.emit('open', {}); }
    if (this.time >= (this.rank + 1) * DUEL.age) { this.rank++; me.emit('rank', { n: this.rank + 1, fresh: SEND_IDS.filter(t => SENDS[t].rank === this.rank) }); }
    this.brain?.tick(dt);
  }
  // ---- Envois ----
  offer(type) { const s = SENDS[type], k = DUEL.cost ** this.rank; return { n: s.n, cost: Math.round(s.cost * k), income: Math.max(1, Math.round(s.income * k)), open: this.rank >= s.rank, rank: s.rank + 1 }; }
  // Raison pour laquelle l'envoi est impossible, ou null.
  refusal(from, type) { const o = this.offer(type); return !this.open ? 'closed' : !o.open ? 'locked' : this.other(from).queue.length > DUEL.crowd ? 'crowd' : from.gold < o.cost ? 'gold' : null; }
  send(from, type) {
    if (from.phase !== 'play') return false;
    const why = this.refusal(from, type); if (why) { from.emit('deny', { why }); return false; }
    const o = this.offer(type); from.gold -= o.cost; from.income += o.income; from.sent += o.n;
    this.pack(this.other(from), type, o); from.emit('send', { type, ...o }); return true;
  }
  // Fait sortir un groupe du portail de `to`.
  pack(to, type, o) {
    const hp = waveHp(1) * ENEMIES[type].hp * SENDS[type].hp * DUEL.hp ** this.rank, bounty = Math.max(1, Math.round(o.cost * DUEL.bounty / o.n));
    let at = Math.max(to.time + .3, (to.queue.at(-1)?.at ?? 0) + DUEL.gap); for (let i = 0; i < o.n; i++, at += DUEL.gap) to.queue.push({ at, type, wave: 1, hp, bounty });
  }
  storm() { const type = pick(SEND_IDS); if (!this.stormy) { this.stormy = true; this.me.emit('storm', {}); } for (const g of [this.me, this.foe]) this.pack(g, type, this.offer(type)); }
}

// ---- L'adversaire ----
// `delay` : secondes entre deux décisions ; `share` : part de l'or consacrée aux envois, atteinte peu à peu en cinq minutes ; `idle` : décisions gâchées ; `wise` : choisit ses tours et ses monstres selon ce qu'il voit ; `purse` : ce qu'il touche de son revenu.
export const SKILLS = {
  facile: { delay: 3, share: .3, idle: .35, wise: false, purse: .65 },
  normal: { delay: 1.6, share: .5, idle: .1, wise: false, purse: .92 },
  difficile: { delay: .7, share: .72, idle: 0, wise: true, purse: 1.1 },
};
const MIX = ['canon', 'givre', 'archer', 'arcane', 'foudre', 'canon', 'forge', 'arcane', 'givre', 'foudre', 'canon', 'arcane'], pick = a => a[Math.random() * a.length | 0];

export class Brain {
  constructor(duel, me, foe, skill) {
    // Un labyrinthe en serpentin : des murs une rangée sur deux, ouverts d'un côté puis de l'autre.
    let left = Math.random() < .5; const plan = [];
    for (const r of [8, 6, 4, 2, 0]) { for (let i = 0; i < 13; i++) plan.push([left ? 14 - i : 1 + i, r]); left = !left; }
    Object.assign(this, { duel, me, foe, skill, plan, wait: 1, want: null, built: 0, defence: 0, attack: 0, scare: 0, lives: me.lives });
  }
  tick(dt) {
    this.scare = Math.max(0, this.scare - dt); if (this.me.lives < this.lives) { this.lives = this.me.lives; this.scare = 25; }
    if ((this.wait -= dt) > 0) return; this.wait = this.skill.delay * (.7 + Math.random() * .6);
    if (Math.random() >= this.skill.idle) for (let i = 0; i < 3 && this.act(); i++);
  }
  // Fait une action, ou renvoie false s'il faut attendre (or insuffisant, case occupée).
  act() {
    const { me, duel } = this, total = this.defence + this.attack;
    const share = Math.min(this.skill.share, .2 + (this.skill.share - .2) * duel.time / 300), solid = [...me.towers.values()].filter(t => !t.def.brick || t.level > 1).length >= Math.min(8, 2 + duel.time / 60);      // d'abord de quoi tenir
    if (!this.want) this.want = duel.open && solid && !this.scare && this.attack < total * share && !me.enemies.some(e => e.rest < 9) ? this.chooseSend() || this.chooseDefence() : this.chooseDefence();
    const w = this.want, gold = me.gold; if (!w) return false; w.since ??= me.time;
    if (this.scare && w.kind === 'send') { this.want = null; return true; }
    if (gold < w.cost()) { if (me.time - w.since > 25) this.want = null; return false; }      // trop cher pour l'instant : autre idée
    const done = w.run(); this.want = null; if (done) this[w.kind === 'send' ? 'attack' : 'defence'] += gold - me.gold; return done;
  }
  chooseSend() {
    const { duel, me, foe, skill } = this, open = SEND_IDS.filter(t => { const o = duel.offer(t); return o.open && o.cost <= me.gold + me.income * .4; }); if (!open.length) return null; let type = pick(open.slice(-4));
    if (skill.wise) {      // cherche la faille : peu de défense contre les volants, ou des tours qui ne font que des dégâts physiques
      const T = [...foe.towers.values()].filter(t => t.def.dmg && t.level > 1), sum = f => T.filter(f).reduce((s, t) => s + t.spent, 1), all = sum(() => true);
      const best = { gargouille: sum(t => t.def.air) < all * .55, dragon: sum(t => t.def.air) < all * .55, brute: sum(t => t.def.dtype === 'phys') > all * .5, golem: sum(t => t.def.dtype === 'magic') > all * .5 };
      const good = open.filter(t => best[t]); if (good.length && Math.random() < .6) type = pick(good);
    }
    return { kind: 'send', cost: () => duel.offer(type).cost, run: () => !duel.refusal(me, type) && duel.send(me, type) };
  }
  chooseDefence() {
    const { me, plan } = this, defs = me.map.defs, todo = plan.filter(([c, r]) => me.isFree(c, r)), T = [...me.towers.values()], real = T.filter(t => !(t.def.brick && t.level === 1)).length, bricks = plan.length - todo.length;
    if (todo.length && (bricks < 10 || real >= bricks / 5)) { const [c, r] = todo[0]; return { kind: 'wall', cost: () => defs.archer.cost, run: () => { if (!me.refusal('archer', c, r)) return !!me.build('archer', c, r); if (!me.enemies.length) this.plan = plan.filter(p => p !== todo[0]); return false; } }; }
    const up = T.filter(t => me.upgradeCost(t) !== null && !(t.def.brick && t.level === 1 && real < 6)).sort((a, b) => me.upgradeCost(a) - me.upgradeCost(b))[0];
    if (up && (Math.random() < .55 || real > 24)) return { kind: 'up', cost: () => me.upgradeCost(up) ?? 0, run: () => me.towers.has(me.keyOf(up)) && me.upgrade(up) };
    let type = MIX[this.built % MIX.length]; if (this.skill.wise && me.enemies.some(e => e.def.fly) && !defs[type].air) type = pick(['arcane', 'foudre', 'givre']);
    if (type === 'archer') { this.built++; type = 'canon'; }
    const at = this.site(type); if (!at) return up ? { kind: 'up', cost: () => me.upgradeCost(up) ?? 0, run: () => me.upgrade(up) } : null;
    return { kind: 'new', cost: () => defs[type].cost, run: () => { this.built++; return !me.refusal(type, ...at) && !!me.build(type, ...at); } };
  }
  // Meilleur archer de base à remplacer : celui dont la portée couvre le plus de trajet.
  site(type) {
    const { me } = this, R = me.map.defs[type].range?.[0] || 1.5, path = [], P = me.route.pts;
    for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < l; t += .6) path.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]); }
    let best = null; for (const t of me.towers.values()) if (t.def.brick && t.level === 1) { const x = cellX(t.c), z = cellZ(t.r), s = path.filter(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < R * R).length * (.8 + Math.random() * .4); if (!best || s > best[0]) best = [s, t.c, t.r]; }
    return best && [best[1], best[2]];
  }
}
