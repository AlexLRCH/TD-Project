// Décor : île flottante, cases, château, portail, ciel.
import * as THREE from 'three';
import { COLS, ROWS, DECOR, RESERVED, FLOOR, ARENA, MAPS, WAYPOINTS, cellX, cellZ, vertX, vertZ, cellKey } from './config.js';
import { LAND } from './game.js';
import { SPAWN, ZONE } from './maze.js';
import { Builder, C } from './models.js';

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, s = 7) => new THREE.CylinderGeometry(a, b, h, s);
const cone = (r, h, s = 7) => new THREE.ConeGeometry(r, h, s), ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();

function tree(b, x, z, s = 1, y = 0) {
  const pine = rnd() < .62, g = [0x2f7a3c, 0x3f8f3f, 0x5aa044, 0x2a6b48][rnd() * 4 | 0], o = { ry: rnd() * 6 };
  b.add(cyl(.05 * s, .08 * s, .3 * s, 5), C.woodD, x, y + .13 * s, z);
  if (pine) for (let i = 0; i < 3; i++) b.add(cone((.34 - i * .08) * s, .38 * s, 7), shade(g, .85 + i * .16), x, y + (.38 + i * .22) * s, z, o);
  else b.add(ico(.28 * s), g, x, y + .5 * s, z, o).add(ico(.2 * s), shade(g, 1.2), x + .12 * s, y + .68 * s, z + .05 * s, o);
}
function rock(b, x, z, s = 1, y = 0) {
  b.add(ico(.26 * s), 0x8b8a90, x, y + .1 * s, z, { s: [1.1, .8, 1], ry: rnd() * 6 }).add(ico(.15 * s), 0xa3a1a4, x + .2 * s, y + .06 * s, z + .14 * s, { ry: rnd() * 6 });
}
function bush(b, x, z, s = 1, y = 0) { for (let i = 0; i < 3; i++) b.add(ico((.13 + rnd() * .07) * s), [0x3f7f37, 0x4f9340, 0x356f35][i], x + (rnd() - .5) * .25 * s, y + .07 * s, z + (rnd() - .5) * .25 * s, { ry: rnd() * 6 }); }
function fern(b, x, z, s = 1, y = 0) { const n = 5 + (rnd() * 3 | 0), a0 = rnd() * 6; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.28; b.add(cone(.035 * s, .3 * s, 3), i % 2 ? 0x6fb23c : 0x4f9636, x + Math.sin(a) * .1 * s, y + .09 * s, z + Math.cos(a) * .1 * s, { ry: a, rx: .95 }); } }
let low = LAND.classique.low, top = 0;         // cases creusées et première rangée de la carte en cours de construction
const isPath = (c, r) => c >= 0 && r >= top && c < COLS && r < ROWS && low.has(cellKey(c, r));
const pathAtXZ = (x, z) => isPath(Math.floor(x + COLS / 2), Math.floor(z + ROWS / 2));

const [GATE_X, GATE] = WAYPOINTS[WAYPOINTS.length - 1];
// Le chemin : une tranchée pavée, bordée de falaises.
function trench(b, arena) {
  const ROCK = [0x8f8b82, 0x7d7971, 0x9d988c, 0x6e6a63];
  // Cœur plein sous l'herbe au bord du vide : aucun jour dans les angles des falaises.
  for (let r = top; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!isPath(c, r) && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([p, q]) => isPath(c + p, r + q))) b.add(box(.74, -FLOOR - .1, .74), 0x5c574f, cellX(c), FLOOR / 2 - .1, cellZ(r)).add(box(1, .1, 1), 0x54493c, cellX(c), FLOOR - .1, cellZ(r));
  for (let r = top; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (isPath(c, r)) {
    const x = cellX(c), z = cellZ(r); b.add(box(1, .1, 1), shade(0x54493c, .92 + rnd() * .16), x, FLOOR - .09, z);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!isPath(c + dx, r + dz)) {
      if (!arena && r === GATE && dz === -1 && (c === GATE_X || c === GATE_X - 1)) continue;      // la porte du château reste dégagée
      const ex = x + dx * .5, ez = z + dz * .5, ry = Math.atan2(dx, dz), px = dz, pz = dx;    // (px, pz) : direction le long de la paroi
      const H = -FLOOR; b.add(new THREE.PlaneGeometry(1.04, H), shade(0x6a655c, .9 + rnd() * .2), ex - dx * .1, FLOOR / 2 - .05, ez - dz * .1, { ry: ry + Math.PI, rx: -.17 });   // seule la face visible
      for (let i = 0; i < 4; i++) { const t = -.38 + i * .25 + (rnd() - .5) * .12, h = .3 + rnd() * .22; b.add(ico(.5), shade(ROCK[rnd() * 4 | 0], .9 + rnd() * .2), ex + px * t - dx * .06, FLOOR * (.35 + rnd() * .35), ez + pz * t - dz * .06, { ry: ry + (rnd() - .5) * .5, rz: (rnd() - .5) * .5, s: [.34 + rnd() * .14, h * 2, .26 + rnd() * .1] }); }
      for (let i = 0; i < 3; i++) { const t = -.34 + i * .33 + (rnd() - .5) * .14; b.add(ico(.12 + rnd() * .05), shade(ROCK[rnd() * 4 | 0], 1.02 + rnd() * .16), ex + px * t - dx * .05, -.02, ez + pz * t - dz * .05, { ry: rnd() * 6, s: [1.25, .75, 1] }); }
      for (let i = 0; i < 2; i++) b.add(ico(.07 + rnd() * .07), ROCK[rnd() * 4 | 0], ex + px * (rnd() - .5) * .9 - dx * .24, FLOOR, ez + pz * (rnd() - .5) * .9 - dz * .24, { ry: rnd() * 6 });
      const q = (rnd() - .5) * .8; if (rnd() < .45) fern(b, ex + px * q - dx * .1, ez + pz * q - dz * .1, .8 + rnd() * .4, .02); if (rnd() < .3) fern(b, ex - px * q - dx * .27, ez - pz * q - dz * .27, .8, FLOOR);
      if (rnd() < .3) b.add(ico(.13), 0x5d8f3a, ex + px * q - dx * .1, -.12 - rnd() * .3, ez + pz * q - dz * .1, { s: [1.3, 1.5, .9], ry });
    }
  }
  if (arena) {      // arène : quatre dalles par case, en damier, pour lire où construire ; plus sombres là où c'est interdit
    for (let r = top; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (isPath(c, r)) for (let i = 0; i < 4; i++) {
      const k = cellKey(c, r), hex = arena.has(k) ? (c + r) % 2 ? 0x8d7c69 : 0x776a5d : ZONE.has(k) ? 0x4c5f6c : 0x5a5058;
      b.add(box(.46, .06, .46), shade(hex, .93 + rnd() * .13), cellX(c) + (i % 2 - .5) * .49, FLOOR - .03 + rnd() * .018, cellZ(r) + ((i >> 1) - .5) * .49, { ry: (rnd() - .5) * .04 });
    }
    return;
  }
  const S = .43, K = S * Math.SQRT1_2;      // dalles posées en diagonale
  for (let u = -32; u <= 32; u++) for (let v = -32; v <= 32; v++) {
    const x = (u - v) * K, z = (u + v) * K, m = .3; if (![[m, 0], [-m, 0], [0, m], [0, -m]].every(([p, q]) => pathAtXZ(x + p, z + q)) || rnd() < .04) continue;
    b.add(box(S * .92, .06, S * .92), shade([0x8a7a68, 0x7c6e60, 0x94836f, 0x72675c][rnd() * 4 | 0], .92 + rnd() * .14), x, FLOOR - .03 + rnd() * .022, z, { ry: Math.PI / 4 + (rnd() - .5) * .05 });
  }
}
// Contour de l'île, un peu irrégulier. Son milieu recule quand la carte est plus longue.
const midZ = () => top / 2, halfZ = () => (ROWS - top) / 2;
function rim(a, k = 1) {
  const HX = COLS / 2 + 1.5, HZ = halfZ() + 1.5, c = Math.cos(a), s = Math.sin(a), n = 5, r = 1 / Math.pow(Math.abs(c / HX) ** n + Math.abs(s / HZ) ** n, 1 / n);
  const w = 1 + .035 * Math.sin(a * 5 + 1) + .025 * Math.sin(a * 11);
  return [c * r * w * k, midZ() + s * r * w * k];
}

function island(b) {
  const GX = COLS / 2, GZ = halfZ(), corner = Math.atan2(GZ, GX), A = [...Array.from({ length: 56 }, (_, i) => i / 56 * Math.PI * 2 + .02), corner, Math.PI - corner, Math.PI + corner, 2 * Math.PI - corner].sort((a, b) => a - b);
  const N = A.length, rings = [[1, -.02, 0x5f9a3c], [1.0, -.4, 0x8a6a48], [.96, -1.6, 0x7a5c45], [.7, -2.5, 0x6a5048], [.42, -3.7, 0x5b4650], [.12, -4.9, 0x4c3e50]];
  const P = rings.map(([k, y], j) => Array.from({ length: N }, (_, i) => {
    const [x, z] = rim(A[i], k * (j > 1 ? .9 + rnd() * .2 : 1)); return [x, y + (j > 1 ? (rnd() - .5) * .7 : 0), z];
  }));
  const tri = (a, c, d, hex) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...c, ...d]), 3)); b.add(g, hex); };
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) {
    const n = (i + 1) % N, hex = shade(rings[j + 1][2], .85 + rnd() * .3);
    tri(P[j][i], P[j][n], P[j + 1][i], hex); tri(P[j][n], P[j + 1][n], P[j + 1][i], hex);
  }
  // Dessus : un anneau d'herbe autour du quadrillage, pour laisser la tranchée ouverte.
  const inner = A.map(a => { const c = Math.cos(a), s = Math.sin(a), k = Math.min(GX / Math.max(1e-6, Math.abs(c)), GZ / Math.max(1e-6, Math.abs(s))); return [c * k, -.02, midZ() + s * k]; });
  for (let i = 0; i < N; i++) { const n = (i + 1) % N, hex = i % 2 ? 0x5f9a3c : 0x5a9439; tri(inner[i], P[0][n], P[0][i], hex); tri(inner[i], inner[n], P[0][n], hex); }
}

// Château au bout de la tranchée, tourné vers le joueur. Sa porte s'ouvre dans la falaise, au niveau du chemin.
function castle(b) {
  const [ex, ey] = WAYPOINTS[WAYPOINTS.length - 1], x = vertX(ex), zg = vertZ(ey), z = zg - 1.5, gem = (r, X, Y, Z) => b.add(new THREE.OctahedronGeometry(r), C.gold, X, Y, Z, { glow: .5 });
  const T = (dx, dz, h, r, y0 = 0) => {
    b.add(cyl(r, r * 1.14, h, 8), C.stoneL, x + dx, y0 + h / 2, z + dz).add(cyl(r * 1.22, r, .14, 8), C.stone, x + dx, y0 + h, z + dz);
    b.add(cone(r * 1.34, r * 2.5, 8), C.blue, x + dx, y0 + h + .06 + r * 1.25, z + dz); gem(.07, x + dx, y0 + h + r * 2.6 + .06, z + dz);
  };
  b.add(box(3.8, .12, 2.75), C.stoneD, x, .04, z);
  for (const s of [-1, 1]) {
    T(s * 1.55, -1.05, 1.5, .32); T(s * 1.55, 1.05, 1.3, .32); b.add(box(.24, .85, 1.9), C.stone, x + s * 1.55, .43, z).add(box(.95, .85, .24), C.stone, x + s * .95, .43, z + 1.1);
    for (let i = 0; i < 3; i++) b.add(box(.16, .14, .26), C.stoneL, x + s * (.68 + i * .28), .92, z + 1.1);
    b.add(box(.34, .62, .04), C.red, x + s * .95, .46, z + 1.24).add(box(.15, .15, .05), C.gold, x + s * .95, .52, z + 1.245, { rz: Math.PI / 4 });
    b.add(cyl(.25, .3, 1.5, 8), C.stoneL, x + s * .78, FLOOR + .75, zg + .04).add(cyl(.31, .25, .12, 8), C.stone, x + s * .78, FLOOR + 1.52, zg + .04).add(cone(.33, .55, 8), C.blue, x + s * .78, FLOOR + 1.85, zg + .04);
    b.add(box(.07, .14, .07), 0xffd97a, x + s * .56, FLOOR + .72, zg + .28, { glow: 1 });
  }
  b.add(box(3.1, .85, .24), C.stone, x, .43, z - 1.1).add(box(1.2, .5, .34), C.stone, x, FLOOR + 1.16, zg).add(box(1.3, .1, .42), C.stoneL, x, FLOOR + 1.44, zg);
  b.add(box(1.16, .95, .1), 0x17110f, x, FLOOR + .47, zg + .06); for (let i = -2; i <= 2; i++) b.add(box(.05, .3, .05), C.ironL, x + i * .2, FLOOR + .8, zg + .14);
  b.add(cyl(.62, .72, 2.1, 9), C.stoneL, x, 1.05, z - .2).add(cyl(.78, .62, .2, 9), C.stone, x, 2.1, z - .2).add(cone(.84, 1.5, 9), C.blue, x, 2.95, z - .2); gem(.12, x, 3.78, z - .2);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; b.add(box(.14, .28, .1), 0xffd97a, x + Math.sin(a) * .63, 1.5, z - .2 + Math.cos(a) * .63, { ry: a, glow: 1 }); }
}
const PX = vertX(WAYPOINTS[0][0]) + .38, PZ = vertZ(WAYPOINTS[0][1]), PY = FLOOR + .8;
function portal(b) {
  for (let i = 0; i < 10; i++) { const a = -.3 + i / 9 * (Math.PI + .6); b.add(box(.38, .38, .34), i % 2 ? 0x4a4058 : 0x5e5270, PX, PY + Math.sin(a) * .9, PZ + Math.cos(a) * .9, { rx: -a, s: 1 + (i % 3) * .08 }); }
  for (const s of [-1, 1]) b.add(cone(.15, .85, 5), 0x3b3348, PX, PY + .72, PZ + s * 1.02, { rx: s * .4 }).add(new THREE.OctahedronGeometry(.11), C.violetL, PX + .24, PY - .1, PZ + s * .92, { glow: 1 });
  b.add(new THREE.OctahedronGeometry(.15), C.violetL, PX + .2, PY + .95, PZ, { glow: 1 });
}
// Labyrinthe : le portail est un puits à plat dans le sol, pour ne rien cacher au joueur.
function pit(b) {
  const [x, z] = SPAWN; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; b.add(box(.36, .13, .2), i % 2 ? 0x4a4058 : 0x5e5270, x + Math.sin(a) * .9, FLOOR + .03, z + Math.cos(a) * .9, { ry: a, s: 1 + (i % 3) * .07 }); }
  for (const s of [-1, 1]) for (const [d, h] of [[.8, .5], [-.8, .34]]) b.add(cone(.12, h, 5), 0x3b3348, x + s * .84, FLOOR + h / 2, z + d, { rz: s * -.2 }).add(new THREE.OctahedronGeometry(.1), C.violetL, x + s * .84, FLOOR + h + .06, z + d, { glow: 1 });
}
// La zone à défendre, au fond : des cristaux le long de la falaise et une borne à chaque bout de la ligne.
const [ZX0, ZX1, ZR0, ZR1] = ARENA.zone, ZL = vertX(ZX0), ZR = vertX(ZX1), ZB = vertZ(ZR0), ZF = vertZ(ZR1);
function sanctuary(b) {
  const gem = (x, z, h, lean = 0) => b.add(new THREE.OctahedronGeometry(.5), [0x58c8f0, 0x8fe4ff, 0x3a9fd8][rnd() * 3 | 0], x, FLOOR + h * .42, z, { s: [h * .34, h, h * .34], ry: rnd() * 6, rz: lean, glow: .55 });
  for (let i = 0; i < 7; i++) { const x = ZL + 1 + i * (ZR - ZL - 2) / 6, big = i % 2 ? .8 : 1.25; gem(x, ZB + .42, big); gem(x - .27, ZB + .5, big * .6, .35); gem(x + .25, ZB + .56, big * .5, -.35); rock(b, x + .1, ZB + .34, .8, FLOOR); }
  for (const s of [-1, 1]) { const x = s * (ZR - .32); b.add(cyl(.2, .26, .5, 6), C.stone, x, FLOOR + .25, ZF - .3).add(cyl(.26, .2, .1, 6), C.stoneL, x, FLOOR + .52, ZF - .3); b.add(new THREE.OctahedronGeometry(.19), 0x8fe4ff, x, FLOOR + .82, ZF - .3, { s: [.8, 1.3, .8], glow: .8 }); }
}

// Le relief d'un mode de jeu, en un seul objet.
function land(id) {
  const b = new Builder(), maze = id === 'labyrinthe'; seed = 7; low = LAND[id].low; top = MAPS[id].top;
  island(b);
  for (let r = top; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = cellKey(c, r), x = cellX(c), z = cellZ(r), v = .95 + rnd() * .1;
    if (low.has(k)) continue;
    b.add(box(1, .16, 1), shade(maze ? 0x63a23a : (c + r) % 2 ? 0x6fae42 : 0x62a03a, v), x, -.05, z);     // damier discret pour lire les cases
    if (maze) { const q = rnd(); if (r === ROWS - 1) { if (q < .5) bush(b, x, z + .2, 1.1, .03); else if (q < .7) fern(b, x, z, 1.2, .03); } else if (q < .5) tree(b, x, z, 1 + rnd() * .4, .03); else if (q < .65) rock(b, x, z, 1.1, .03); else if (q < .85) bush(b, x, z, 1.2, .03); }
    for (let i = 0; i < 2; i++) if (rnd() < .5) b.add(cone(.03, .13, 3), [0x8fd050, 0x55903a][i], x + (rnd() - .5) * .9, .08, z + (rnd() - .5) * .9, { rx: (rnd() - .5) * .5 });
    if (rnd() < .12) b.add(ico(.035), [0xffe27a, 0xff9ab0, 0xffffff][rnd() * 3 | 0], x + (rnd() - .5) * .8, .07, z + (rnd() - .5) * .8, { glow: .2 });
  }
  trench(b, maze && LAND[id].build);
  if (!maze) for (const [c, r] of DECOR.tree) { tree(b, cellX(c), cellZ(r), 1.15 + rnd() * .3, .03); if (rnd() < .6) tree(b, cellX(c) + .3, cellZ(r) + .28, .6, .03); }
  if (!maze) for (const [c, r] of DECOR.rock) rock(b, cellX(c), cellZ(r), 1.25, .03);
  for (let i = 0; i < 78; i++) {
    const a = i / 78 * Math.PI * 2, [x, z] = rim(a, .905 + rnd() * .055);
    if (Math.abs(x) < COLS / 2 + .2 && Math.abs(z - midZ()) < halfZ() + .2) continue;
    // Devant le joueur, seulement des buissons bas : rien ne doit cacher la carte.
    if (z > ROWS / 2 - 1) rnd() < .6 ? bush(b, x, z, 1.1 + rnd() * .5, -.02) : rnd() < .5 ? rock(b, x, z, .8, -.02) : fern(b, x, z, 1.3, -.02);
    else rnd() < .8 ? tree(b, x, z, .9 + rnd() * .6, -.02) : rock(b, x, z, 1, -.02);
  }
  if (maze) { pit(b); sanctuary(b); } else { castle(b); portal(b); } return b.build();
}

const makeSwirl = () => new THREE.Mesh(new THREE.CircleGeometry(.82, 28), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float t;void main(){float r=length(p),a=atan(p.y,p.x);float s=.5+.5*sin(a*3.+r*9.-t*3.5);float s2=.5+.5*sin(a*2.-r*13.+t*2.2);
      vec3 c=mix(vec3(.10,.02,.26),vec3(.62,.24,1.),s*.75);c=mix(c,vec3(1.,.72,1.),pow(s2*s,3.)*.8);gl_FragColor=vec4(c,smoothstep(1.,.86,r));\n#include <colorspace_fragment>\n}`,
  }));
const flatSwirl = m => { m.position.set(SPAWN[0], FLOOR + .035, SPAWN[1]); m.rotation.set(-Math.PI / 2, 0, 0); return m; };
// Zone à défendre : une nappe de lumière bleue sur toute la largeur, qui rougit là où un monstre passe.
const makeZone = () => {
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(ZR - ZL, ZF - ZB).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { t: { value: 0 }, hit: { value: 0 }, hx: { value: 0 } },
    vertexShader: 'varying vec2 p;void main(){p=vec2(position.x,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float t,hit,hx;void main(){float y=p.y*2.;float wave=pow(.5+.5*sin(y*6.-t*2.2),6.);float line=smoothstep(.14,.06,y),glow=exp(-y*1.7);vec2 q=vec2(abs(fract(p.x+.5)-.5),y-.62);float dots=smoothstep(.07,.04,abs(q.x*1.1+q.y))*step(q.x,.3);
      vec3 c=mix(vec3(.07,.30,.85),vec3(.30,.80,1.),max(wave*.55,glow));c=mix(c,vec3(.88,.98,1.),max(line,dots*.75));float a=.34+.16*wave+.38*glow+line*.4+dots*.35;
      float k=hit*smoothstep(3.2+hit*1.5,.2,abs(p.x-hx));c=mix(c,vec3(1.,.16,.08),k);a=mix(a,.95,k*.8);gl_FragColor=vec4(c,min(a,1.));\n#include <colorspace_fragment>\n}`,
  }));
  zone.position.set((ZL + ZR) / 2, FLOOR + .03, (ZF + ZB) / 2); zone.renderOrder = 1; return zone;
};
export const RIVAL = { at: [14.9, .4, -.6], scale: .4, tilt: .16, yaw: -.24 };

export function makeWorld(material) {
  const group = new THREE.Group(), lands = {};
  // Chaque relief est construit à la première utilisation, puis gardé.
  const build = key => { if (!lands[key]) { const m = lands[key] = new THREE.Mesh(land(key), material); m.receiveShadow = m.castShadow = true; group.add(m); } return lands[key]; };
  const show = id => {
    const { maze, duel } = MAPS[id], m = build(maze ? 'labyrinthe' : 'classique'); for (const k in lands) lands[k].visible = lands[k] === m;
    zone.visible = !!maze; rival.visible = !!duel; islets.visible = !duel; if (duel && !rival.userData.land) rival.add(rival.userData.land = new THREE.Mesh(m.geometry, material));
    if (maze) flatSwirl(swirl); else { swirl.position.set(PX, PY, PZ); swirl.rotation.set(0, Math.PI / 2, 0); }
  };

  // Petits îlots et nuages autour.
  const f = new Builder();
  for (const [x, y, z, s] of [[-13, -1.5, -6, 1.3], [13.5, .4, -7, 1], [-12.5, .6, 6.5, .8], [13, -2.2, 6, 1.1]]) {
    f.add(cyl(1.1 * s, 1.0 * s, .22 * s, 8), 0x6fae45, x, y, z).add(cone(1.02 * s, 1.9 * s, 8), 0x7a5c45, x, y - 1.05 * s, z, { rx: Math.PI });
    tree(f, x + .3 * s, z, s, y + .1); tree(f, x - .4 * s, z + .3 * s, .7 * s, y + .1); rock(f, x + .1, z - .5 * s, .9 * s, y + .1);
  }
  const islets = new THREE.Mesh(f.build(), material); group.add(islets);

  const swirl = makeSwirl();
  group.add(swirl);
  const zone = makeZone();
  zone.visible = false; group.add(zone);
  // Duel : l'île de l'adversaire, en miniature, à droite et un peu plus loin.
  const rival = new THREE.Group(), swirl2 = flatSwirl(makeSwirl()), zone2 = makeZone(); rival.add(swirl2, zone2); rival.position.set(...RIVAL.at); rival.scale.setScalar(RIVAL.scale); rival.rotation.set(RIVAL.tilt, RIVAL.yaw, 0, 'YXZ'); rival.visible = false; group.add(rival);
  let last = 0; const zones = [zone, zone2].map(z => z.material.uniforms), swirls = [swirl, swirl2].map(w => w.material.uniforms);
  return {
    group, rival, show, breach(x, foe) { const Z = zones[foe ? 1 : 0]; Z.hit.value = 1; Z.hx.value = x; },
    update(t) { for (const Z of zones) { Z.t.value = t; Z.hit.value = Math.max(0, Z.hit.value - Math.min(.1, t - last) * .8); } last = t; for (const w of swirls) w.t.value = t; islets.position.y = Math.sin(t * .4) * .15; },
  };
}

// Le ciel reste fixe par rapport au joueur même quand il déplace la carte : c'est ce qui évite le mal de mer.
export function makeSky() {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d);float h=n.y;
      vec3 c=mix(vec3(1.,.66,.42),vec3(.98,.80,.62),smoothstep(-.02,.10,h));c=mix(c,vec3(.40,.66,.80),smoothstep(.08,.42,h));c=mix(c,vec3(.13,.33,.58),smoothstep(.35,1.,h));
      c=mix(c,vec3(.52,.44,.58),smoothstep(-.02,-.35,h));c=mix(c,vec3(.24,.26,.44),smoothstep(-.3,-1.,h));
      float s=max(dot(n,normalize(vec3(-.55,.16,-.8))),0.);c+=vec3(1.,.7,.35)*(pow(s,350.)*1.2+pow(s,14.)*.28);
      gl_FragColor=vec4(pow(c,vec3(2.2)),1.);\n#include <colorspace_fragment>\n}`,
  }));
  dome.renderOrder = -10; dome.frustumCulled = false; g.add(dome);
  const b = new Builder(); seed = 41;
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.28, d = 38 + rnd() * 30, y = -16 + rnd() * 9, s = 2.2 + rnd() * 3;
    for (let k = 0; k < 4; k++) b.add(ico(s * (.6 + rnd() * .5), 1), 0xffe9d8, Math.sin(a) * d + (k - 1.5) * s * .9, y + rnd() * s * .3, Math.cos(a) * d + rnd() * s, { s: [1.2, .55, 1], glow: .45 });
  }
  const clouds = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x6a5560 })); g.add(clouds);
  return { group: g, update(t) { clouds.rotation.y = t * .004; } };
}
