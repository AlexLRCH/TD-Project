// Décor : île flottante, cases, château, portail, ciel.
import * as THREE from 'three';
import { COLS, ROWS, DECOR, WAYPOINTS, cellX, cellZ, cellKey } from './config.js';
import { PATH_CELLS, PATH } from './game.js';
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
// Contour de l'île, un peu irrégulier.
const HX = COLS / 2 + 1.5, HZ = ROWS / 2 + 1.5;
function rim(a, k = 1) {
  const c = Math.cos(a), s = Math.sin(a), n = 5, r = 1 / Math.pow(Math.abs(c / HX) ** n + Math.abs(s / HZ) ** n, 1 / n);
  const w = 1 + .035 * Math.sin(a * 5 + 1) + .025 * Math.sin(a * 11);
  return [c * r * w * k, s * r * w * k];
}

function island(b) {
  const N = 56, rings = [[1, -.05, 0x6fae45], [1.0, -.4, 0x8a6a48], [.9, -1.3, 0x7a5c45], [.7, -2.5, 0x6a5048], [.42, -3.7, 0x5b4650], [.12, -4.9, 0x4c3e50]];
  const P = rings.map(([k, y], j) => Array.from({ length: N }, (_, i) => {
    const [x, z] = rim(i / N * Math.PI * 2, k * (j > 1 ? .9 + rnd() * .2 : 1)); return [x, y + (j > 1 ? (rnd() - .5) * .7 : 0), z];
  }));
  const tri = (a, c, d, hex) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...c, ...d]), 3)); b.add(g, hex); };
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) {
    const n = (i + 1) % N, hex = shade(rings[j + 1][2], .85 + rnd() * .3);
    tri(P[j][i], P[j][n], P[j + 1][i], hex); tri(P[j][n], P[j + 1][n], P[j + 1][i], hex);
  }
  for (let i = 0; i < N; i++) tri([0, -.05, 0], P[0][(i + 1) % N], P[0][i], i % 2 ? 0x6fae45 : 0x69a641);
}

function castle(b) {
  const x = cellX(15) - .15, z = cellZ(10), T = (dx, dz, h, r) => {
    b.add(cyl(r, r * 1.12, h, 8), C.stoneL, x + dx, h / 2, z + dz).add(cyl(r * 1.22, r, .12, 8), C.stone, x + dx, h, z + dz);
    b.add(cone(r * 1.32, r * 2.5, 8), C.blue, x + dx, h + .05 + r * 1.25, z + dz).add(new THREE.OctahedronGeometry(.06), C.gold, x + dx, h + r * 2.6 + .05, z + dz, { glow: .5 });
  };
  b.add(box(1.7, .1, 2.7), C.stoneD, x, .03, z);
  T(-.62, -1.05, 1.0, .25); T(-.62, 1.05, 1.0, .25); T(.62, -1.05, 1.15, .25); T(.62, 1.05, 1.15, .25);
  for (const s of [-1, 1]) b.add(box(1.1, .66, .2), C.stone, x, .33, z + s * 1.05).add(box(.2, .66, .6), C.stone, x - .62, .33, z + s * .72);
  b.add(box(.2, .66, 1.9), C.stone, x + .62, .33, z).add(box(.24, .3, .9), C.stone, x - .62, .82, z);
  b.add(box(.05, .62, .78), 0x3a2a24, x - .58, .32, z);                                 // porte
  b.add(cyl(.42, .48, 1.5, 8), C.stoneL, x + .16, .75, z).add(cyl(.52, .42, .16, 8), C.stone, x + .16, 1.5, z).add(cone(.56, 1.05, 8), C.blue, x + .16, 2.1, z).add(new THREE.OctahedronGeometry(.09), C.gold, x + .16, 2.68, z, { glow: .6 });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.add(box(.1, .2, .1), 0xffd97a, x + .16 + Math.sin(a) * .42, 1.12, z + Math.cos(a) * .42, { glow: 1 }); }
  for (const s of [-1, 1]) b.add(box(.03, .5, .22), C.red, x - .75, .72, z + s * .68).add(box(.035, .1, .1), C.gold, x - .755, .78, z + s * .68);
}
function portal(b) {
  const x = cellX(0) - .1, z = cellZ(2);
  for (let i = 0; i < 9; i++) { const a = -.25 + i / 8 * (Math.PI + .5); b.add(box(.34, .34, .32), i % 2 ? 0x4a4058 : 0x5e5270, x, .72 + Math.sin(a) * .8, z + Math.cos(a) * .8, { rx: -a, s: 1 + (i % 3) * .08 }); }
  for (const s of [-1, 1]) b.add(cone(.13, .7, 5), 0x3b3348, x, 1.3, z + s * 1.0, { rx: s * .45 }).add(new THREE.OctahedronGeometry(.1), C.violetL, x + .2, .7, z + s * .85, { glow: 1 });
  b.add(new THREE.OctahedronGeometry(.13), C.violetL, x + .18, 1.55, z, { glow: 1 });
}

export function makeWorld(material) {
  const group = new THREE.Group(), b = new Builder();
  island(b);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = cellKey(c, r), x = cellX(c), z = cellZ(r), v = .95 + rnd() * .1;
    if (PATH_CELLS.has(k)) {
      b.add(box(1, .06, 1), shade(0xcfa468, v), x, -.05, z);
      for (let i = 0; i < 2; i++) b.add(cyl(.05 + rnd() * .06, .08 + rnd() * .06, .03, 6), shade(0xb48d5c, v), x + (rnd() - .5) * .8, -.012, z + (rnd() - .5) * .8);
    } else {
      b.add(box(1, .16, 1), shade((c + r) % 2 ? 0x7dbd4c : 0x71b045, v), x, -.05, z);     // damier discret pour lire les cases
      if (rnd() < .3) b.add(cone(.03, .1, 4), 0x9ad860, x + (rnd() - .5) * .8, .07, z + (rnd() - .5) * .8);
      if (rnd() < .1) b.add(ico(.035), [0xffe27a, 0xff9ab0, 0xffffff][rnd() * 3 | 0], x + (rnd() - .5) * .8, .07, z + (rnd() - .5) * .8, { glow: .2 });
    }
  }
  // Bordure de pierres le long du chemin.
  for (let i = 6; i < PATH.length - 6; i += 9) for (const s of [-1, 1]) {
    const p = PATH[i], q = PATH[i + 3], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
    b.add(ico(.07 + rnd() * .04), shade(0xa9a49a, .85 + rnd() * .3), p[0] - dz / l * .52 * s, .02, p[1] + dx / l * .52 * s, { s: [1, .7, 1], ry: rnd() * 6 });
  }
  for (const [c, r] of DECOR.tree) { tree(b, cellX(c), cellZ(r), 1.15 + rnd() * .3, .03); if (rnd() < .6) tree(b, cellX(c) + .3, cellZ(r) + .28, .6, .03); }
  for (const [c, r] of DECOR.rock) rock(b, cellX(c), cellZ(r), 1.25, .03);
  for (let i = 0; i < 78; i++) {
    const a = i / 78 * Math.PI * 2, [x, z] = rim(a, .905 + rnd() * .055);
    if (Math.abs(x) < COLS / 2 + .2 && Math.abs(z) < ROWS / 2 + .2) continue;
    if (Math.abs(z - cellZ(10)) < 1.6 && x > 0 || Math.abs(z - cellZ(2)) < 1.1 && x < 0) continue;
    rnd() < .8 ? tree(b, x, z, .8 + rnd() * .55, -.05) : rock(b, x, z, 1, -.05);
  }
  castle(b); portal(b);
  const ground = new THREE.Mesh(b.build(), material); ground.receiveShadow = ground.castShadow = true; group.add(ground);

  // Petits îlots et nuages autour.
  const f = new Builder();
  for (const [x, y, z, s] of [[-13, -1.5, -6, 1.3], [13.5, .4, -7, 1], [-12.5, .6, 6.5, .8], [13, -2.2, 6, 1.1]]) {
    f.add(cyl(1.1 * s, 1.0 * s, .22 * s, 8), 0x6fae45, x, y, z).add(cone(1.02 * s, 1.9 * s, 8), 0x7a5c45, x, y - 1.05 * s, z, { rx: Math.PI });
    tree(f, x + .3 * s, z, s, y + .1); tree(f, x - .4 * s, z + .3 * s, .7 * s, y + .1); rock(f, x + .1, z - .5 * s, .9 * s, y + .1);
  }
  const islets = new THREE.Mesh(f.build(), material); group.add(islets);

  const swirl = new THREE.Mesh(new THREE.CircleGeometry(.72, 28), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float t;void main(){float r=length(p),a=atan(p.y,p.x);float s=.5+.5*sin(a*3.+r*9.-t*3.5);float s2=.5+.5*sin(a*2.-r*13.+t*2.2);
      vec3 c=mix(vec3(.10,.02,.26),vec3(.62,.24,1.),s*.75);c=mix(c,vec3(1.,.72,1.),pow(s2*s,3.)*.8);gl_FragColor=vec4(c,smoothstep(1.,.86,r));\n#include <colorspace_fragment>\n}`,
  }));
  swirl.position.set(cellX(0) - .1, .72, cellZ(2)); swirl.rotation.y = Math.PI / 2; group.add(swirl);
  return { group, update(t) { swirl.material.uniforms.t.value = t; islets.position.y = Math.sin(t * .4) * .15; } };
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
