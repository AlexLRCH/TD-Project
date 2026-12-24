// Panneaux affichés dans le casque : dessinés sur un canvas 2D, posés sur un plan 3D, cliquables au rayon.
import * as THREE from 'three';
import { TOWERS, TOWER_IDS, DIFFICULTY, LAST_WAVE, MAPS, maxLevel, INTEREST, INTEREST_TIME, waveInfo, DUEL, SEND_IDS, ENEMIES } from './config.js';

export const UI = { wood: '#2b1912', wood2: '#3d261a', gold: '#e3ad48', ink: '#fbeccd', dim: '#cdb48f', btn: '#5f3d26', btnH: '#8a5c37', go: '#3d7a33', goH: '#54a045', bad: '#8d2f28', badH: '#b44339', sel: '#2a5aa8', selH: '#3a72cc', off: '#45332a' };
const TITLE = 'Almendra, Georgia, serif', TEXT = '"Alegreya Sans", system-ui, sans-serif';

export function statLines(game, t) {
  const d = t.def, i = t.level - 1, up = t.level < maxLevel(d), f = v => String(+v.toFixed(v < 10 ? 1 : 0)).replace('.', ','), row = (label, a, b, u = '') => [label, f(a) + u, up && f(b) !== f(a) ? f(b) + u : null], out = [];
  if (d.dmg) out.push(row(d.attack === 'ball' ? 'Dégâts de zone' : 'Dégâts', game.damageOf(t), up ? game.damageOf(t, t.level + 1) : 0));
  if (d.rate) out.push(row('Tirs par seconde', 1 / d.rate[i], up ? 1 / d.rate[i + 1] : 0));
  if (d.range) out.push(row('Portée (cases)', d.range[i], d.range[i + 1]));
  if (d.slow) out.push(row('Ralentissement', d.slow[i] * 100, d.slow[i + 1] * 100, ' %'));
  if (d.chain) out.push(row('Cibles touchées', d.chain[i], d.chain[i + 1]));
  if (d.income) out.push(row('Or par vague', d.income[i], d.income[i + 1]));
  if (d.aura) out.push(row('Bonus de dégâts', d.aura[i] * 100, d.aura[i + 1] * 100, ' %'));
  return out;
}
export const waveText = n => waveInfo(n).map(w => `${w.count} ${w.name.toLowerCase()}${w.boss && w.count > 1 ? 's' : ''}${w.tag ? ` (${w.tag})` : ''}`).join(', ');
// Intérêts : la règle avant la première vague, puis ce que rapportera la prochaine échéance.
export const justPaid = g => g.time - (g.duel ? g.paidAt : g.interestLast.at) < 1.8 * g.speed;
// Part du délai déjà écoulée avant le prochain versement.
export const payProgress = g => g.duel ? 1 - g.duel.payIn / DUEL.every : g.wave ? 1 - g.interestIn / INTEREST_TIME : 0;
export const interestText = g => g.duel ? justPaid(g) ? `Revenu reçu : +${g.income} or` : `Revenu : +${g.income} or dans ${Math.max(1, Math.ceil(g.duel.payIn))} s` : !g.wave ? `Intérêts : ${INTEREST * 100} % toutes les ${INTEREST_TIME} s` : justPaid(g) ? `Intérêts reçus : +${g.interestLast.gain} or` : `Intérêts : +${g.interestGain()} or dans ${Math.max(1, Math.ceil(g.interestIn))} s`;
// Labyrinthe : longueur du trajet, et ce qu'elle deviendrait avec la construction visée.
export const routeText = (g, peek) => { if (!g.map.maze || !g.route) return ''; const n = Math.round(g.route.len); if (peek && !peek.ok()) return 'Ici, le passage serait bouché'; const m = peek ? Math.round(peek.route.len) : n; return m === n ? `Trajet : ${n} cases` : `Trajet : ${n} → ${m} cases`; };
// Duel : ouverture des portails, puis rang des monstres.
export const rankText = g => { const d = g.duel; if (!d) return ''; return !d.open ? `Portails ouverts dans ${Math.max(1, Math.ceil(DUEL.prep - d.time))} s` : d.stormy ? `Mort subite, rang ${d.rank + 1}` : `Rang ${d.rank + 1}, suivant dans ${Math.max(1, Math.ceil((d.rank + 1) * DUEL.age - d.time))} s`; };
export const packName = (type, n) => { const s = ENEMIES[type].name; return n > 1 ? `${n} ${s.toLowerCase()}` : s; };
// Titre et phrases de l'écran de fin.
export const endText = g => {
  const won = g.phase === 'won', d = g.duel, level = DIFFICULTY[g.difficulty].name.toLowerCase(), s = n => n > 1 ? 's' : '';
  if (d) return [won ? 'Victoire !' : 'Ton adversaire gagne', won ? `L’adversaire n’a plus de vies. Il t’en restait ${g.lives}.` : `Il lui restait ${d.foe.lives} vie${s(d.foe.lives)} en difficulté ${level}.`, `${g.kills} monstre${s(g.kills)} abattu${s(g.kills)}, ${g.sent} envoyé${s(g.sent)}, revenu final : ${g.income} or par minute.`];
  return [won ? 'Victoire !' : g.map.maze ? 'La zone est tombée' : 'Le château est tombé', won ? `Brumeval est sauvé, avec ${g.lives} vies restantes.` : `Tu as tenu jusqu’à la vague ${g.wave}.`, `${g.kills} monstres abattus en difficulté ${level}.`];
};
export const inPlay = n => `${n} monstre${n > 1 ? 's' : ''} en jeu`;

class Panel {
  constructor(w, pw, ph, key, draw) {
    this.w = w; this.h = w * ph / pw; this.pw = pw; this.ph = ph; this.key = key; this.paint = draw; this.buttons = []; this.hover = null; this.last = null; this.wait = 0;
    const c = document.createElement('canvas'); c.width = pw; c.height = ph; this.g = c.getContext('2d');
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.w, this.h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, side: THREE.DoubleSide }));
    this.mesh.renderOrder = 20; this.mesh.visible = false;
  }
  update(dt) {
    if (!this.mesh.visible) { this.last = null; return; } this.wait -= dt;
    const k = this.key() + '|' + this.hover; if (k === this.last || (this.wait > 0 && this.last !== null && k.split('|').pop() === this.last.split('|').pop())) return;
    this.last = k; this.wait = .12; this.buttons = []; this.g.clearRect(0, 0, this.pw, this.ph); this.paint(this); this.tex.needsUpdate = true;
  }
  // Renvoie { t, id } si le rayon touche le panneau.
  hit(ray) {
    if (!this.mesh.visible) return null; const m = INV.copy(this.mesh.matrixWorld).invert(), o = O.copy(ray.origin).applyMatrix4(m), d = V.copy(ray.direction).transformDirection(m);
    if (Math.abs(d.z) < 1e-5) return null; const t = -o.z / d.z; if (t <= 0) return null; const x = o.x + d.x * t, y = o.y + d.y * t; if (Math.abs(x) > this.w / 2 || Math.abs(y) > this.h / 2) return null;
    const px = (x / this.w + .5) * this.pw, py = (.5 - y / this.h) * this.ph, b = this.buttons.find(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h && !b.off);
    return { t: P.set(x, y, 0).applyMatrix4(this.mesh.matrixWorld).distanceTo(ray.origin), id: b ? b.id : null, panel: this };
  }
  // ---- Dessin ----
  box(x, y, w, h, r, fill, stroke, lw = 4) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } }
  frame() { const { pw: w, ph: h } = this; this.box(5, 5, w - 10, h - 10, 34, UI.wood, UI.gold, 9); this.box(20, 20, w - 40, h - 40, 24, null, '#6d4a2a', 4); }
  text(s, x, y, size, { c = UI.ink, a = 'left', w = 400, font = TEXT, max } = {}) { const g = this.g; g.font = `${w} ${size}px ${font}`; g.fillStyle = c; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(s, x, y, max); return g.measureText(s).width; }
  wrap(s, x, y, size, max, lh, o = {}) { this.g.font = `${o.w || 400} ${size}px ${TEXT}`; let l = ''; for (const w of s.split(' ')) { if (l && this.g.measureText(l + ' ' + w).width > max) { this.text(l, x, y, size, o); y += lh; l = w; } else l = l ? l + ' ' + w : w; } this.text(l, x, y, size, o); return y + lh; }
  button(id, x, y, w, h, label, { kind = 'btn', size = 40, off = false, sub } = {}) {
    const hot = this.hover === id && !off; this.buttons.push({ id, x, y, w, h, off }); this.box(x, y, w, h, 18, off ? UI.off : hot ? UI[kind + 'H'] : UI[kind], hot ? '#fff3cf' : off ? '#5a463a' : UI.gold, hot ? 7 : 4);
    if (label) this.text(label, x + w / 2, y + h / 2 - (sub ? size * .45 : 0), size, { a: 'center', w: 700, c: off ? '#a08c78' : UI.ink, max: w - 24 }); if (sub) this.text(sub, x + w / 2, y + h / 2 + size * .62, size * .72, { a: 'center', c: off ? '#a08c78' : '#f0dcb4', max: w - 24 });
  }
  coin(x, y, r) { const g = this.g; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#f6c343'; g.fill(); g.lineWidth = r * .22; g.strokeStyle = '#a86f14'; g.stroke(); g.beginPath(); g.arc(x, y, r * .5, 0, 7); g.strokeStyle = '#fbe08a'; g.lineWidth = r * .16; g.stroke(); }
  heart(x, y, r) { const g = this.g; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.9, y - r * .3, x - r * .9, y - r * 1.4, x, y - r * .45); g.bezierCurveTo(x + r * .9, y - r * 1.4, x + r * 1.9, y - r * .3, x, y + r); g.fillStyle = '#e8463c'; g.fill(); }
}
const INV = new THREE.Matrix4(), O = new THREE.Vector3(), V = new THREE.Vector3(), P = new THREE.Vector3();

// app : { game, ui, icons, opts, save }
export function makePanels(app) {
  const { game, ui, icons } = app;
  const palette = new Panel(.27, 1024, 944, () => [game.gold, game.mapId, interestText(game), routeText(game, app.peek), game.lives, game.wave, game.countdown === null ? '' : Math.ceil(game.countdown), game.speed, ui.placing, game.canCallWave(), game.enemies.length, game.phase, ui.tab, ui.spy, rankText(game), game.duel?.foe.lives, game.duel?.pay(game.duel.foe), game.duel?.foe.queue.length > DUEL.crowd].join(), p => {
    p.frame();
    p.coin(84, 82, 28); p.text(game.gold, 126, 84, 58, { w: 800, c: '#ffd968' }); p.heart(414, 80, 27); p.text(game.lives, 456, 84, 58, { w: 800, c: game.lives <= 5 ? '#ff7a66' : UI.ink });
    const duel = game.duel, sending = duel && ui.tab === 'send';
    if (duel) { p.text('Adversaire', 838, 84, 42, { a: 'right', c: UI.dim }); p.heart(878, 80, 27); p.text(duel.foe.lives, 984, 84, 58, { w: 800, a: 'right' }); } else p.text(`Vague ${game.wave}${game.endless ? '' : ' / ' + LAST_WAVE}`, 980, 84, 46, { w: 700, a: 'right' });
    const paid = justPaid(game), maze = game.map.maze, W = maze ? 466 : 944; p.box(40, 130, W, 52, 14, paid ? '#6b4a12' : UI.wood2); if (payProgress(game) && !paid) p.box(40, 130, Math.max(28, W * payProgress(game)), 52, 14, '#5a3f1c');
    p.text(interestText(game), 40 + W / 2, 157, 36, { a: 'center', w: paid ? 800 : 500, c: paid ? '#ffd968' : UI.ink, max: W - 24 });
    if (sending) { p.box(518, 130, 466, 52, 14, UI.wood2); p.text(rankText(game), 751, 157, 36, { a: 'center', w: 500, max: 442 }); }
    else if (maze) { const bad = app.peek && !app.peek.ok(); p.box(518, 130, 466, 52, 14, bad ? '#6e2620' : UI.wood2); p.text(routeText(game, app.peek), 751, 157, 36, { a: 'center', w: 500, max: 442 }); }
    if (sending) SEND_IDS.forEach((t, i) => {
      const o = duel.offer(t), why = duel.refusal(game, t), x = 40 + (i % 4) * 238, y = 198 + (i / 4 | 0) * 262, poor = game.gold < o.cost; p.button('send:' + t, x, y, 226, 250, '', { off: !o.open });
      p.g.globalAlpha = !o.open ? .25 : why ? .5 : 1; p.g.drawImage(icons[t], x + 47, y + 2, 132, 132); p.g.globalAlpha = 1; p.text(packName(t, o.n), x + 113, y + 146, 35, { a: 'center', w: 700, max: 212, c: o.open ? UI.ink : '#a08c78' });
      if (!o.open) { p.text(`au rang ${o.rank}`, x + 113, y + 202, 36, { a: 'center', c: '#a08c78' }); return; }
      p.coin(x + 74, y + 184, 15); p.text(o.cost, x + 100, y + 186, 38, { w: 800, c: poor ? '#ff8c78' : '#ffd968' }); p.text(`+${o.income} par min`, x + 113, y + 225, 34, { a: 'center', w: 700, c: '#9be27a' });
    }); else Object.keys(game.map.defs).forEach((t, i) => {
      const x = 40 + (i % 4) * 238, y = 198 + (i / 4 | 0) * 262, sel = ui.placing === t, cost = game.map.defs[t].cost, poor = game.gold < cost;
      p.button('pick:' + t, x, y, 226, 250, '', { kind: sel ? 'sel' : 'btn' }); p.g.globalAlpha = poor ? .45 : 1; p.g.drawImage(icons[t], x + 38, y + 4, 150, 150); p.g.globalAlpha = 1;
      p.text(TOWERS[t].short, x + 113, y + 172, 40, { a: 'center', w: 700 }); p.coin(x + 74, y + 217, 16); p.text(cost, x + 100, y + 219, 40, { w: 800, c: poor ? '#ff8c78' : '#ffd968' });
    });
    if (duel && !sending) p.button('spy', 40 + 2 * 238, 198 + 262, 226, 250, ui.spy ? 'Revenir' : 'Espionner', { kind: ui.spy ? 'sel' : 'btn', size: 42, sub: ui.spy ? 'à mon arène' : 'l’adversaire' });
    if (!sending) p.button('pick:none', 40 + 3 * 238, 198 + 262, 226, 250, 'Pointer', { kind: ui.placing ? 'btn' : 'sel', size: 42, sub: 'améliorer, vendre' });
    const n = game.wave + 1, can = game.canCallWave(), txt = game.phase !== 'play' ? '' : can ? waveText(n) : game.wave >= LAST_WAVE && !game.endless ? 'Dernière vague !' : 'Les monstres arrivent…';
    if (duel) p.button('wave', 40, 734, 632, 164, sending ? 'Construire' : 'Envoyer des monstres', { kind: sending ? 'btn' : 'go', size: 50, sub: sending ? 'revenir aux tours' : duel.open ? `chez l’adversaire, revenu +${duel.offer('gobelin').income} et plus` : rankText(game).toLowerCase() });
    else p.button('wave', 40, 734, 632, 164, can ? `Lancer la vague ${n}${game.countdown !== null ? ` (${Math.ceil(game.countdown)} s)` : ''}` : inPlay(game.enemies.length), { kind: 'go', off: !can, size: 50, sub: txt });
    p.button('speed', 688, 734, 140, 164, '×' + game.speed, { size: 60, sub: 'vitesse' }); p.button('pause', 844, 734, 140, 164, 'II', { size: 54, sub: 'pause' });
  });

  const tower = new Panel(.3, 900, 720, () => { const t = ui.selected; return t ? [t.id, t.level, t.buff, game.canSell(), game.gold >= (game.upgradeCost(t) ?? 0), t.kills].join() : ''; }, p => {
    const t = ui.selected; if (!t) return; p.frame(); p.g.drawImage(icons[t.type], 36, 30, 150, 150);
    p.text(t.def.name, 200, 84, 58, { font: TITLE, w: 700, c: '#ffdf94', max: 560 }); p.text(`Niveau ${t.level} sur ${maxLevel(t.def)}${t.def.dmg ? `, ${t.kills} monstre${t.kills > 1 ? 's' : ''} abattu${t.kills > 1 ? 's' : ''}` : ''}`, 200, 142, 36, { c: UI.dim });
    p.button('close', 776, 44, 84, 84, '×', { size: 60 }); let y = 222;
    for (const [l, a, b] of statLines(game, t)) { p.text(l, 56, y, 42, { c: UI.dim }); const w = p.text(a, 480, y, 44, { w: 800 }); if (b) { p.text('→', 498 + w, y, 40, { c: UI.dim }); p.text(b, 548 + w, y, 44, { w: 800, c: '#9be27a' }); } y += 58; }
    if (t.buff) p.text(`Forge voisine : +${Math.round(t.buff * 100)} % de dégâts`, 56, y, 38, { c: '#ffb066' }); else if (!t.def.dmg) p.text(t.def.desc, 56, y, 38, { c: UI.dim, max: 780 });
    const c = game.upgradeCost(t); p.button('upgrade', 40, 552, 500, 124, c === null ? 'Niveau maximum' : `Améliorer : ${c} or`, { kind: 'go', off: c === null || game.gold < c, size: 46 }); p.button('sell', 560, 552, 300, 124, `Vendre : +${game.sellValue(t)}`, { kind: 'bad', size: 42, off: !game.canSell() });
  });

  const menu = new Panel(.92, 1240, 1092, () => [ui.menu, app.opts.difficulty, app.opts.map, app.opts.hand, app.opts.sound, app.save?.wave, app.save?.gold].join(), p => {
    p.frame(); const m = 620, big = (id, y, l, k = 'btn', o = {}) => p.button(id, 320, y, 600, 104, l, { kind: k, size: 48, ...o });
    if (ui.menu === 'title') {
      p.text('Brumeval', m, 114, 138, { a: 'center', font: TITLE, w: 700, c: '#ffdf94' }); Object.entries(MAPS).forEach(([k, d], i) => p.button('map:' + k, 170 + i * 304, 198, 290, 92, d.name, { kind: app.opts.map === k ? 'sel' : 'btn', size: 46 })); p.text(MAPS[app.opts.map].desc, m, 328, 38, { a: 'center', c: UI.dim, max: 1080 });
      Object.entries(DIFFICULTY).forEach(([k, d], i) => p.button('diff:' + k, 170 + i * 304, 366, 290, 92, d.name, { kind: app.opts.difficulty === k ? 'sel' : 'btn', size: 44 }));
      p.button('new', app.save ? 170 : 320, 480, app.save ? 442 : 600, 112, 'Nouvelle partie', { kind: 'go', size: 50 }); if (app.save) p.button('load', 628, 480, 442, 112, 'Reprendre', { kind: 'go', size: 50, sub: `vague ${app.save.wave}, ${app.save.gold} or` });
      const R = app.opts.hand === 'right', a = R ? 'droite' : 'gauche', o = R ? 'gauche' : 'droite', b = R ? 'A' : 'X', c = R ? 'B' : 'Y', d = R ? 'X' : 'A', e = R ? 'Y' : 'B';
      [[`Gâchette (${a})`, MAPS[app.opts.map].maze ? 'construire ; maintenue, tracer un mur d’archers' : 'construire ou choisir une tour'], [`${b} et ${c}`, `améliorer la tour visée, annuler`], [`Stick (${a})`, '← → changer de tour, ↑ ↓ zoomer'], ['Poignées', 'saisir la carte ; à deux mains, zoomer et tourner'], [`${d} et ${e} (${o})`, MAPS[app.opts.map].duel ? 'tours ou envois, changer la vitesse' : 'lancer la vague, changer la vitesse'], [`Stick (${o})`, '← → tourner la carte, ↑ ↓ l’incliner']]
        .forEach(([k, v], i) => { p.text(k, 420, 646 + i * 50, 38, { a: 'right', w: 700, c: '#ffd968' }); p.text(v, 446, 646 + i * 50, 38, { max: 740 }); });
      p.button('hand', 170, 958, 442, 84, `Main qui vise : ${a}`, { size: 36 }); p.button('sound', 628, 958, 442, 84, `Son : ${app.opts.sound ? 'activé' : 'coupé'}`, { size: 36 });
    } else if (ui.menu === 'pause') {
      p.text('Pause', m, 130, 120, { a: 'center', font: TITLE, w: 700, c: '#ffdf94' });
      big('resume', 230, 'Reprendre', 'go'); big('recenter', 352, 'Replacer la carte devant moi'); big('hand', 474, `Main qui vise : ${app.opts.hand === 'right' ? 'droite' : 'gauche'}`); big('sound', 596, `Son : ${app.opts.sound ? 'activé' : 'coupé'}`); big('quit', 718, 'Abandonner la partie', 'bad'); big('exitvr', 840, 'Quitter la VR');
    } else if (ui.menu === 'end') {
      const won = game.phase === 'won', more = won && !game.duel, T = endText(game); p.text(T[0], m, 170, won ? 150 : 104, { a: 'center', font: TITLE, w: 700, c: won ? '#ffdf94' : '#ff9a86', max: 1120 });
      p.text(T[1], m, 300, 50, { a: 'center', max: 1120 }); p.text(T[2], m, 366, 42, { a: 'center', c: UI.dim, max: 1120 });
      if (more) big('endless', 470, 'Continuer sans fin', 'go'); big('new', more ? 594 : 470, 'Rejouer', more ? 'btn' : 'go'); big('quit', more ? 718 : 594, 'Retour au menu');
    }
  });
  const toast = new Panel(.7, 1100, 200, () => ui.toast?.text + ui.toast?.sub, p => { if (!ui.toast) return; const s = ui.toast.sub; p.box(6, 6, 1088, 188, 40, '#2b1912ee', UI.gold, 7); p.text(ui.toast.text, 550, s ? 72 : 100, 64, { a: 'center', font: TITLE, w: 700, c: '#ffdf94', max: 1030 }); if (s) p.text(s, 550, 142, 42, { a: 'center', max: 1030 }); });
  // Pancarte au-dessus de l'île adverse, hors des panneaux cliquables : unités du plateau, pas des mètres.
  const sign = new Panel(14.5, 1100, 170, () => game.duel ? [game.duel.foe.lives, game.duel.pay(game.duel.foe)].join() : '', p => { const d = game.duel; if (!d) return; p.box(6, 6, 1088, 158, 40, '#2b1912ee', UI.gold, 8); p.text('Adversaire', 50, 88, 82, { font: TITLE, w: 700, c: '#ffdf94' }); p.heart(520, 82, 40); p.text(d.foe.lives, 580, 88, 88, { w: 800 }); p.coin(760, 85, 32); p.text(`+${d.pay(d.foe)}`, 806, 88, 76, { w: 700, c: '#ffd968', max: 260 }); });
  return { palette, tower, menu, toast, sign, all: [menu, tower, palette, toast] };
}
