// Interface écran (souris ou tactile), pour jouer ou tester sans casque.
import { TOWERS, TOWER_IDS, LAST_WAVE, MAPS, maxLevel, SEND_IDS } from './config.js';
import { statLines, waveText, inPlay, interestText, justPaid, payProgress, routeText, rankText, packName, endText } from './panels.js';

const $ = id => document.getElementById(id), set = (e, s) => { if (e.textContent !== s) e.textContent = s; };
export function makeHud(app) {
  const { game, ui, icons } = app; let shown = '';
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) app.act(b.dataset.act); });
  for (const t of TOWER_IDS) {
    const b = document.createElement('button'); b.className = 'card'; b.dataset.act = 'pick:' + t; icons[t].setAttribute('aria-hidden', 'true');
    const n = document.createElement('span'), c = document.createElement('b'); n.textContent = TOWERS[t].short; c.textContent = TOWERS[t].cost; b.append(icons[t], n, c); $('cards').append(b);
  }
  for (const t of SEND_IDS) {
    const b = document.createElement('button'); b.className = 'card'; b.dataset.act = 'send:' + t; icons[t].setAttribute('aria-hidden', 'true');
    b.append(icons[t], document.createElement('span'), document.createElement('b'), document.createElement('i')); $('sends').append(b);
  }
  return function update(inXR) {
    document.body.dataset.menu = ui.menu || ''; document.body.classList.toggle('xr', inXR);
    set($('gold'), String(game.gold)); set($('lives'), String(game.lives)); const duel = game.duel, sending = !!duel && ui.tab === 'send'; $('waveBox').classList.toggle('foe', !!duel); set($('waveL'), duel ? innerWidth > 940 ? 'Adversaire' : 'Rival' : 'Vague'); $('waveH').toggleAttribute('hidden', !duel); set($('waveN'), duel ? String(duel.foe.lives) : game.endless ? String(game.wave) : `${game.wave} / ${LAST_WAVE}`);
    const paid = justPaid(game); set($('interest'), interestText(game)); $('interest').classList.toggle('paid', paid); $('interest').style.setProperty('--p', `${Math.round(payProgress(game) * 100)}%`);
    const rk = rankText(game); $('rank').hidden = !rk; set($('rank'), rk); $('spyBtn').hidden = !duel; set($('spyBtn'), ui.spy ? 'Mon arène' : 'Espionner'); $('cards').hidden = sending; $('sends').hidden = !sending;
    if (sending) for (const b of $('sends').children) { const t = b.dataset.act.slice(5), o = duel.offer(t), [, n, c, i] = b.children; b.disabled = !o.open; set(n, packName(t, o.n)); set(c, o.open ? String(o.cost) : `rang ${o.rank}`); set(i, o.open ? `+${o.income}/min` : ''); b.classList.toggle('poor', o.open && game.gold < o.cost); b.title = `${packName(t, o.n)} : ${o.cost} or, revenu +${o.income} par minute`; }
    const way = ui.spy ? `Revenu adverse : +${game.duel.pay(game.duel.foe)} or` : routeText(game, app.peek); $('route').hidden = !way; set($('route'), way); $('route').classList.toggle('bad', !ui.spy && !!app.peek && !app.peek.ok());
    for (const b of $('cards').children) { const t = b.dataset.act.slice(5); b.classList.toggle('on', ui.placing === t); const d = game.map.defs[t]; b.hidden = !d; if (!d) continue; set(b.lastElementChild, String(d.cost)); b.title = `${d.name} : ${d.desc}`; b.classList.toggle('poor', game.gold < d.cost); b.setAttribute('aria-pressed', ui.placing === t); }
    const can = game.canCallWave(); if (duel) { $('waveBtn').disabled = false; set($('waveBtn').firstElementChild, sending ? 'Construire' : 'Envoyer des monstres'); set($('waveInfo'), sending ? 'revenir aux tours' : 'et augmenter ton revenu'); set($('speedBtn'), '×' + game.speed); } else { $('waveBtn').disabled = !can; set($('waveBtn').firstElementChild, can ? `Lancer la vague ${game.wave + 1}${game.countdown !== null ? ` (${Math.ceil(game.countdown)} s)` : ''}` : inPlay(game.enemies.length));
    set($('waveInfo'), can ? waveText(game.wave + 1) : game.wave >= LAST_WAVE && !game.endless ? 'Dernière vague !' : 'Les monstres arrivent…'); set($('speedBtn'), '×' + game.speed); }
    const t = ui.selected; $('tower').hidden = !t || !!ui.menu; set($('hint'), sending ? 'Chaque envoi coûte de l’or une fois, mais augmente ton revenu pour toute la partie.' : ui.placing ? `${TOWERS[ui.placing].name} : ${game.map.defs[ui.placing].desc}.` : 'Clique sur une tour pour l’améliorer ou la vendre.');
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
    if (ui.menu === 'end') { const T = endText(game); set($('endTitle'), T[0]); set($('endText'), T[1] + ' ' + T[2]); $('endlessBtn').hidden = game.phase !== 'won' || !!duel; }
    $('toast').classList.toggle('show', !!ui.toast && !ui.menu); if (ui.toast) { set($('toastT'), ui.toast.text); set($('toastS'), ui.toast.sub || ''); }
  };
}
