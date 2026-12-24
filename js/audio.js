// Sons et musique entièrement synthétisés : aucun fichier audio.
let ctx, master, music, noise, last = {}, on = true;
export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createDynamicsCompressor(); const out = ctx.createGain(); out.gain.value = on ? .8 : 0; master.connect(out).connect(ctx.destination); master.out = out;
  music = ctx.createGain(); music.gain.value = .16; music.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setSound(v) { on = v; if (ctx) master.out.gain.setTargetAtTime(v ? .8 : 0, ctx.currentTime, .05); }

function chan(pan, vol) { const g = ctx.createGain(); g.gain.value = vol; const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(master); return g; }
function tone(to, type, f0, f1, dur, vol = 1, at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(to); o.start(t); o.stop(t + dur + .02);
}
function hiss(to, type, f0, f1, dur, vol = 1, at = 0, q = 1) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + dur + .02);
}
// nom : [délai minimal entre deux lectures, fonction]
const S = {
  arrow: [.05, c => { hiss(c, 'bandpass', 2600, 900, .11, .5, 0, 2); tone(c, 'triangle', 320, 120, .07, .25); }],
  ball: [.08, c => { tone(c, 'sine', 150, 38, .3, 1); hiss(c, 'lowpass', 900, 120, .22, .8); }],
  boom: [.07, c => { hiss(c, 'lowpass', 700, 70, .4, .9); tone(c, 'sine', 90, 30, .35, .8); }],
  frost: [.08, c => { tone(c, 'sine', 1500, 2500, .16, .22); tone(c, 'triangle', 2200, 1300, .22, .14, .03); }],
  beam: [.08, c => { tone(c, 'sawtooth', 900, 170, .22, .2); tone(c, 'sine', 1300, 420, .3, .32); }],
  chain: [.08, c => { hiss(c, 'highpass', 1800, 5200, .16, .5); tone(c, 'square', 170, 60, .13, .2); }],
  kill: [.05, c => { tone(c, 'triangle', 420, 110, .14, .4); tone(c, 'sine', 1250, 1700, .09, .16, .05); }],
  boss: [.3, c => { tone(c, 'sawtooth', 130, 34, 1.1, .6); hiss(c, 'lowpass', 1200, 60, 1.1, 1); }],
  build: [0, c => { hiss(c, 'lowpass', 1100, 200, .13, .9); tone(c, 'sine', 190, 85, .16, .9); tone(c, 'triangle', 520, 520, .12, .3, .12); }],
  upgrade: [0, c => [523, 659, 784, 1047].forEach((f, i) => tone(c, 'triangle', f, f, .3, .32, i * .07))],
  sell: [0, c => [1200, 1500, 1150].forEach((f, i) => tone(c, 'square', f, f, .07, .13, i * .06))],
  interest: [.3, c => [[1568, 0], [2093, .07], [2637, .14]].forEach(([f, t]) => { tone(c, 'sine', f, f, .22, .2, t); tone(c, 'triangle', f * 2, f * 2, .08, .06, t); })],
  deny: [.2, c => { tone(c, 'square', 160, 140, .11, .2); tone(c, 'square', 125, 105, .15, .2, .11); }],
  hover: [.03, c => tone(c, 'sine', 850, 850, .035, .09)],
  click: [.03, c => tone(c, 'triangle', 620, 430, .07, .35)],
  horn: [0, c => [[147, 0], [220, .28], [294, .56]].forEach(([f, t]) => { tone(c, 'sawtooth', f, f, .7, .2, t); tone(c, 'sawtooth', f * 1.005, f, .7, .2, t); tone(c, 'sine', f / 2, f / 2, .7, .4, t); })],
  clear: [0, c => [392, 494, 587, 784].forEach((f, i) => tone(c, 'triangle', f, f, .45, .3, i * .1))],
  leak: [.12, c => { tone(c, 'sawtooth', 330, 90, .4, .35); tone(c, 'sine', 85, 48, .5, .9); }],
  send: [.1, c => { tone(c, 'sawtooth', 110, 175, .3, .3); tone(c, 'sawtooth', 165, 262, .3, .2, .08); hiss(c, 'bandpass', 300, 900, .3, .4, 0, 2); }],
  strike: [.25, c => { tone(c, 'triangle', 660, 660, .1, .3); tone(c, 'triangle', 990, 990, .22, .3, .09); }],
  won: [0, c => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { tone(c, 'triangle', f, f, .6, .35, i * .16); tone(c, 'sine', f / 2, f / 2, .6, .35, i * .16); })],
  lost: [0, c => [392, 349, 311, 233, 196].forEach((f, i) => tone(c, 'sawtooth', f, f * .98, .8, .2, i * .3))],
};
export function sfx(name, pan = 0, vol = 1) {
  if (!ctx || !on || ctx.state !== 'running') return; const [gap, f] = S[name], t = ctx.currentTime; if (t - (last[name] ?? -9) < gap) return; last[name] = t;
  f(chan(Math.max(-1, Math.min(1, pan)), .5 * vol));
}
// Petite musique au luth, avec tambour pendant les vagues.
const CH = [[50, 57, 62, 65, 69], [48, 55, 60, 64, 67], [46, 53, 58, 62, 65], [45, 52, 57, 61, 64], [50, 57, 62, 65, 69], [53, 57, 60, 65, 69], [55, 58, 62, 67, 70], [45, 52, 57, 61, 64]];
let next = 0, step = 0;
export function tickMusic(battle) {
  if (!ctx || !on || ctx.state !== 'running') return; if (next < ctx.currentTime - .5) next = ctx.currentTime + .1;
  while (next < ctx.currentTime + .25) {
    const bar = Math.floor(step / 8) % 8, k = step % 8, ch = CH[bar], at = next - ctx.currentTime, hz = m => 440 * 2 ** ((m - 69) / 12), n = [0, 2, 3, 4, 2, 3, 1, 4][k];
    if (k === 0) tone(music, 'sine', hz(ch[0] - 12), hz(ch[0] - 12), 1.8, .8, at);
    if (k % 2 === 0 || Math.random() < .55) tone(music, 'triangle', hz(ch[n] + 12), hz(ch[n] + 12), .9, .55, at);
    if (k % 4 === 2 && Math.random() < .45) tone(music, 'sine', hz(ch[2 + (Math.random() * 3 | 0)] + 24), hz(ch[3] + 24), .7, .25, at);
    if (battle && (k === 0 || k === 3 || k === 6)) { tone(music, 'sine', 95, 45, .26, 1.5, at); hiss(music, 'lowpass', 500, 100, .1, .5, at); }
    next += battle ? .23 : .3; step++;
  }
}
