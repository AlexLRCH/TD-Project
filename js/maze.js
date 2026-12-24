// Mode labyrinthe : calcul du trajet des monstres dans l'arène, selon les tours posées.
import { COLS, ROWS, TOP, ARENA, cellX, cellZ, cellKey, cellAt, vertX, vertZ } from './config.js';

const N = COLS * (ROWS - TOP), rect = ([x0, x1, y0, y1]) => { const out = []; for (let r = y0; r < y1; r++) for (let c = x0; c < x1; c++) out.push(cellKey(c, r)); return out; };
export const HALL = new Set(rect(ARENA.hall)), ZONE = new Set(rect(ARENA.zone));          // portail et zone à défendre : on n'y construit pas
export const ARENA_CELLS = new Set(rect(ARENA.floor));
const FRONT = ARENA.zone[3] - 1;                                                          // rangée de la zone que les monstres touchent en premier
export const SPAWN = [vertX(ARENA.spawn[0]), vertZ(ARENA.spawn[1])], GOAL_Z = vertZ(FRONT) + .2;      // ils ont gagné une fois bien entrés dans la zone
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], BODY = .3;     // demi-largeur d'un monstre
export const keyAt = (x, z) => { const c = Math.floor(x + COLS / 2), r = Math.floor(z + ROWS / 2); return c < 0 || r < TOP || c >= COLS || r >= ROWS ? -1 : cellKey(c, r); };

// Champ de trajets : pour chaque case libre, la distance jusqu'à la zone et la case suivante.
export function makeField(taken, extra = -1) {
  const open = new Uint8Array(N), dist = new Float32Array(N).fill(Infinity), next = new Int16Array(N).fill(-1), todo = [];
  for (const k of ARENA_CELLS) if (k !== extra && !taken.has(k)) open[k] = 1;
  for (let c = ARENA.zone[0]; c < ARENA.zone[1]; c++) { const k = cellKey(c, FRONT); dist[k] = .5; todo.push(k); }
  while (todo.length) {
    let b = 0; for (let i = 1; i < todo.length; i++) if (dist[todo[i]] < dist[todo[b]]) b = i;
    const k = todo[b]; todo[b] = todo[todo.length - 1]; todo.pop(); const [c, r] = cellAt(k);
    for (const [dc, dr] of DIRS) {
      const c2 = c + dc, r2 = r + dr; if (c2 < 0 || r2 < TOP || c2 >= COLS || r2 >= ROWS) continue; const q = cellKey(c2, r2); if (!open[q]) continue;
      if (dc && dr && (!open[cellKey(c2, r)] || !open[cellKey(c, r2)])) continue;      // pas de passage en diagonale entre deux tours
      const d = dist[k] + (dc && dr ? Math.SQRT2 : 1); if (d < dist[q] - 1e-4) { if (dist[q] === Infinity) todo.push(q); dist[q] = d; next[q] = k; }
    }
  }
  return { open, dist, next, jump: new Int16Array(N).fill(-1) };
}
const centre = k => { const [c, r] = cellAt(k); return [cellX(c), cellZ(r)]; };
// Peut-on aller tout droit de (x, z) à (u, w) sans frotter une tour ?
function clear(f, x, z, u, w) {
  const n = Math.max(1, Math.ceil(Math.hypot(u - x, w - z) / .12));
  for (let i = 1; i <= n; i++) { const px = x + (u - x) * i / n, pz = z + (w - z) * i / n; for (const a of [-BODY, BODY]) for (const b of [-BODY, BODY]) { const k = keyAt(px + a, pz + b); if (k < 0 || !f.open[k]) return false; } }
  return true;
}
// Depuis (x, z), dans la case k : la case la plus lointaine du trajet que l'on peut rejoindre en ligne droite.
function furthest(f, k, x, z) { let best = -1; for (let q = f.next[k]; q >= 0; q = f.next[q]) { if (!clear(f, x, z, ...centre(q))) break; best = q; } return best; }

// Trajet complet d'un point jusqu'à la zone, en évitant les zigzags inutiles. (ox, oz) : léger décalage propre à chaque monstre.
export function trace(f, x, z, ox = 0, oz = 0) {
  const k = keyAt(x, z); if (k < 0 || f.dist[k] === Infinity) return null;
  const pts = [], done = (u, w) => (w <= GOAL_Z || clear(f, u, w, u, GOAL_Z)) && pts.push([u, GOAL_Z]);      // plus rien devant : tout droit vers la zone
  if (done(x, z)) return pts;
  let q = furthest(f, k, x, z);
  if (q < 0 && f.next[k] >= 0) q = k;                    // trop près d'une tour : on repasse d'abord par le centre de sa case
  while (q >= 0) { const [u, w] = centre(q); pts.push([u + ox, w + oz]); if (done(u + ox, w + oz) || f.next[q] < 0) break; if (f.jump[q] < 0) { const j = furthest(f, q, ...centre(q)); f.jump[q] = j < 0 ? f.next[q] : j; } q = f.jump[q]; }
  return pts;
}
export function length(x, z, pts) { let l = 0; for (const [u, w] of pts) { l += Math.hypot(u - x, w - z); x = u; z = w; } return l; }

// Fait avancer un monstre de `dist` le long de son trajet (e.path, e.i, e.rest = distance restante).
export function advance(e, dist, turn = 1) {
  let dx = e.tx, dz = e.tz;
  while (dist > 0 && e.i < e.path.length) {
    const [u, w] = e.path[e.i], l = Math.hypot(u - e.x, w - e.z);
    if (l > 1e-6) { dx = (u - e.x) / l; dz = (w - e.z) / l; }
    if (l <= dist) { e.x = u; e.z = w; e.i++; dist -= l; e.rest -= l; } else { e.x += dx * dist; e.z += dz * dist; e.rest -= dist; dist = 0; }
  }
  if (e.i >= e.path.length) e.rest = 0;
  let tx = e.tx + (dx - e.tx) * turn, tz = e.tz + (dz - e.tz) * turn; const l = Math.hypot(tx, tz); if (l < .15) { tx = dx + dz * .3; tz = dz - dx * .3; }      // demi-tour
  const m = Math.hypot(tx, tz) || 1; e.tx = tx / m; e.tz = tz / m; return e;
}
