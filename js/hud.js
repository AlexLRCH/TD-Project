// Interface écran (souris ou tactile), pour jouer ou tester sans casque.
import { TOWERS, TOWER_IDS, DIFFICULTY, LAST_WAVE, MAPS, maxLevel, INTEREST_TIME } from './config.js';
import { statLines, waveText, inPlay, interestText, justPaid, routeText } from './panels.js';

const $ = id => document.getElementById(id), set = (e, s) => { if (e.textContent !== s) e.textContent = s; };
export function makeHud(app) {
  const { game, ui, icons } = app; let shown = '';
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) app.act(b.dataset.act); });
  for (const t of TOWER_IDS) {
    const b = document.createElement('button'); b.className = 'card'; b.dataset.act = 'pick:' + t; icons[t].setAttribute('aria-hidden', 'true');
    const n = document.createElement('span'), c = document.createElement('b'); n.textContent = TOWERS[t].short; c.textContent = TOWERS[t].cost; b.append(icons[t], n, c); $('cards').append(b);
  }
  return function update(inXR) {
    document.body.dataset.menu = ui.menu || ''; document.body.classList.toggle('xr', inXR);
    set($('gold'), String(game.gold)); set($('lives'), String(game.lives)); set($('waveN'), game.endless ? String(game.wave) : `${game.wave} / ${LAST_WAVE}`);
    const paid = justPaid(game); set($('interest'), interestText(game)); $('interest').classList.toggle('paid', paid); $('interest').style.setProperty('--p', game.wave ? `${Math.round((1 - game.interestIn / INTEREST_TIME) * 100)}%` : '0%');
    const way = routeText(game, app.peek); $('route').hidden = !way; set($('route'), way); $('route').classList.toggle('bad', !!app.peek && !app.peek.ok());
    for (const b of $('cards').children) { const t = b.dataset.act.slice(5); b.classList.toggle('on', ui.placing === t); const d = game.map.defs[t]; set(b.lastElementChild, String(d.cost)); b.title = `${d.name} : ${d.desc}`; b.classList.toggle('poor', game.gold < d.cost); b.setAttribute('aria-pressed', ui.placing === t); }
    const can = game.canCallWave(); $('waveBtn').disabled = !can; set($('waveBtn').firstElementChild, can ? `Lancer la vague ${game.wave + 1}${game.countdown !== null ? ` (${Math.ceil(game.countdown)} s)` : ''}` : inPlay(game.enemies.length));
    set($('waveInfo'), can ? waveText(game.wave + 1) : game.wave >= LAST_WAVE && !game.endless ? 'Dernière vague !' : 'Les monstres arrivent…'); set($('speedBtn'), '×' + game.speed);
    const t = ui.selected; $('tower').hidden = !t || !!ui.menu; set($('hint'), ui.placing ? `${TOWERS[ui.placing].name} : ${game.map.defs[ui.placing].desc}.` : 'Clique sur une tour pour l’améliorer ou la vendre.');
    const k = t ? [t.id, t.level, t.buff, t.kills, game.gold >= (game.upgradeCost(t) ?? 0), game.canSell()].join() : '';
    if (k !== shown) {
      shown = k; if (t) {
        set($('tName'), t.def.name); set($('tLevel'), `Niveau ${t.level} sur ${maxLevel(t.def)}${t.buff ? `, forge +${Math.round(t.buff * 100)} %` : ''}`);
        $('tStats').replaceChildren(...statLines(game, t).map(([l, a, b]) => { const d = document.createElement('div'), n = document.createElement('span'), v = document.createElement('b'); n.textContent = l; v.textContent = a; d.append(n, v); if (b) { const i = document.createElement('i'); i.textContent = '→ ' + b; d.append(i); } return d; }));
        const c = game.upgradeCost(t); $('upBtn').disabled = c === null || game.gold < c; $('sellBtn').disabled = !game.canSell(); set($('upBtn'), c === null ? 'Niveau maximum' : `Améliorer (${c} or)`); set($('sellBtn'), `Vendre (+${game.sellValue(t)})`);
      }
    }
    for (const b of document.querySelectorAll('[data-diff]')) b.setAttribute('aria-pressed', b.dataset.diff === app.opts.difficulty);
    for (const b of document.querySelectorAll('[data-map]')) b.setAttribute('aria-pressed', b.dataset.map === app.opts.map); set($('mapDesc'), MAPS[app.opts.map].desc);
    $('loadBtn').hidden = !app.save; if (app.save) set($('loadBtn'), `Reprendre (vague ${app.save.wave})`); for (const s of document.querySelectorAll('.sound')) set(s, `Son : ${app.opts.sound ? 'activé' : 'coupé'}`);
    if (ui.menu === 'end') { const won = game.phase === 'won'; set($('endTitle'), won ? 'Victoire !' : game.map.maze ? 'La zone est tombée' : 'Le château est tombé'); set($('endText'), `${won ? `Brumeval est sauvé, avec ${game.lives} vies restantes.` : `Tu as tenu jusqu’à la vague ${game.wave}.`} ${game.kills} monstres abattus en difficulté ${DIFFICULTY[game.difficulty].name.toLowerCase()}.`); $('endlessBtn').hidden = !won; }
    $('toast').classList.toggle('show', !!ui.toast && !ui.menu); if (ui.toast) { set($('toastT'), ui.toast.text); set($('toastS'), ui.toast.sub || ''); }
  };
}
