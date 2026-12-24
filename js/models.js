// Modèles 3D low-poly, construits à partir de formes simples et fusionnés en une seule géométrie chacun.
import * as THREE from 'three';
import { TOWERS } from './config.js';

export const C = {
  stone: 0x9a9aa3, stoneD: 0x6b6c78, stoneL: 0xc4c2c0, wood: 0x9a6238, woodD: 0x63402a, gold: 0xf4be3c, blue: 0x2f66c4, red: 0xc23a32,
  iron: 0x3d4250, ironL: 0x6d7486, copper: 0xd07a3c, ice: 0x8fe0ff, iceD: 0x4a9fd8, violet: 0x9a4cf0, violetL: 0xd9a0ff, leaf: 0x4f9a3a,
  leafD: 0x35752f, skin: 0xe9b48a, bone: 0xeee3c8, fire: 0xff8a2a, black: 0x23232b,
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s);
const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
const oct = r => new THREE.OctahedronGeometry(r);
const tor = (r, t, rs = 5, ts = 12, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc);

// limb : 0 = fixe ; ±h (<1) = jambe qui balance autour de la hauteur h ; 2 = aile.
// glow : 0 à 1, part de lumière propre.
export class Builder {
  constructor() { this.pos = []; this.col = []; this.glow = []; this.limb = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, s = o.s ?? 1, sc = Array.isArray(s) ? s : [s, s, s];
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(...sc)));
    g.computeBoundingBox();
    const p = g.attributes.position, c = new THREE.Color(color), lo = g.boundingBox.min.y, dy = Math.max(.001, g.boundingBox.max.y - lo);
    for (let i = 0; i < p.count; i++) {
      const k = o.glow ? 1 : .74 + .32 * (p.getY(i) - lo) / dy;    // plus sombre en bas, comme une ombre peinte
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.col.push(c.r * k, c.g * k, c.b * k);
      this.glow.push(o.glow || 0); this.limb.push(o.limb || 0);
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('color', f(this.col, 3));
    g.setAttribute('glow', f(this.glow, 1)); g.setAttribute('limb', f(this.limb, 1));
    g.computeVertexNormals(); return g;
  }
}
const around = (n, r, f, off = 0) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + off; f(Math.sin(a) * r, Math.cos(a) * r, a, i); } };

// ---------- Tours ----------
// base(b, niveau, hauteurDuTir) dessine la partie fixe, head la partie qui vise (vers +z, origine à la hauteur du tir).
const trim = l => [C.woodD, C.blue, C.red, C.gold][l - 1];
const TOWER_MODELS = {
  archer: {
    base(b, l, h) {
      const H = h - .24;
      b.add(cyl(.36, .43, .16), C.stoneD, 0, .08).add(cyl(.27, .35, H - .2), C.stone, 0, .14 + (H - .2) / 2);
      around(9, .3, (x, z, a, i) => b.add(box(.13, .07, .05), i % 2 ? C.stoneL : C.stoneD, x * (1.02 - i * .012), .24 + (i * .37 % 1) * (H - .42), z * (1.02 - i * .012), { ry: a }));
      b.add(cyl(.4, .28, .12), C.woodD, 0, H - .06).add(cyl(.4, .4, .05), C.wood, 0, H + .02);
      around(8, .37, (x, z, a) => b.add(box(.13, .15, .07), l > 2 ? C.stoneL : C.stone, x, H + .1, z, { ry: a }), Math.PI / 8);
      if (l > 1) around(4, .36, (x, z, a) => b.add(box(.17, .3, .03), trim(l), x, H - .17, z, { ry: a, rx: -.12 }), Math.PI / 4);
      if (l > 2) b.add(cyl(.42, .42, .04), C.gold, 0, H + .03);
      if (l > 3) around(4, .4, (x, z) => b.add(cyl(.05, .06, .34, 6), C.stoneL, x, H + .12, z).add(cone(.09, .2), C.blue, x, H + .38, z).add(oct(.035), C.gold, x, H + .5, z, { glow: .5 }));
    },
    head(b, l) {
      const cloak = [0x4c8a3f, C.blue, C.red, C.gold][l - 1], one = (x, z, s) => {
        b.add(cone(.12 * s, .28 * s, 7), cloak, x, -.06, z).add(ico(.075 * s), C.skin, x, .1 * s, z + .015).add(cone(.095 * s, .15 * s, 7), cloak, x, .15 * s, z - .025, { rx: -.35 });
        b.add(tor(.13 * s, .014, 4, 9, Math.PI), C.woodD, x, .02, z + .13 * s, { ry: -Math.PI / 2, rx: 0, rz: -Math.PI / 2 }).add(box(.014, .014, .26 * s), C.bone, x, .02, z + .15 * s);
      };
      if (l < 3) one(0, 0, 1.15); else { one(.12, .02, 1.05); one(-.12, .02, 1.05); }
    },
  },
  canon: {
    base(b, l, h) {
      const H = h - .16;
      b.add(cyl(.4, .43, .14, 10), C.stoneD, 0, .07).add(cyl(.37, .4, H - .12, 10), C.stone, 0, .1 + (H - .12) / 2);
      around(10, .385, (x, z, a, i) => i % 2 || b.add(box(.15, .1, .06), C.stoneL, x, .2 + (i % 4) * .05, z, { ry: a }));
      b.add(cyl(.43, .39, .07, 10), C.woodD, 0, H);
      around(10, .4, (x, z, a) => b.add(box(.12, .12, .08), l > 2 ? C.stoneL : C.stoneD, x, H + .08, z, { ry: a }));
      if (l > 1) b.add(cyl(.45, .45, .05, 10), l > 3 ? C.gold : trim(l), 0, H - .06);
      if (l > 2) around(5, .46, (x, z, a) => b.add(cone(.045, .16, 5), C.iron, x, H * .55, z, { ry: a, rx: Math.PI / 2 }));
    },
    head(b, l) {
      const barrel = (x, s) => {
        b.add(cyl(.1 * s, .14 * s, .56 * s, 9), C.iron, x, .02, .14, { rx: Math.PI / 2 - .22 }).add(cyl(.13 * s, .13 * s, .07, 9), l > 3 ? C.gold : C.ironL, x, .075 * s, .38 * s, { rx: Math.PI / 2 - .22 });
        b.add(cyl(.15 * s, .15 * s, .05, 9), l > 2 ? C.gold : C.copper, x, 0, .02, { rx: Math.PI / 2 - .22 }).add(ico(.13 * s), C.iron, x, -.04, -.13 * s);
      };
      if (l < 4) barrel(0, .9 + l * .09); else { barrel(.14, .92); barrel(-.14, .92); }
      b.add(box(.36, .1, .34), C.wood, 0, -.12, -.02);
      for (const s of [-1, 1]) b.add(cyl(.11, .11, .05, 9), C.woodD, .21 * s, -.1, 0, { rz: Math.PI / 2 });
    },
  },
  givre: {
    base(b, l, h) {
      const H = h - .3;
      b.add(cyl(.38, .44, .14, 6), 0x5f7896, 0, .07).add(cyl(.17, .33, H - .1, 6), 0x7d9cbc, 0, .12 + (H - .1) / 2).add(cyl(.28, .15, .12, 6), 0xa9c8e2, 0, H);
      around(3 + l, .33, (x, z, a, i) => b.add(cone(.07 + l * .008, .3 + (i % 3) * .09 + l * .05, 5), i % 2 ? C.ice : C.iceD, x, .24 + l * .02, z, { ry: a, rx: .3, glow: .25 }));
      if (l > 2) around(6, .27, (x, z, a) => b.add(cone(.04, .2, 4), C.ice, x, H + .12, z, { ry: a, rx: .35, glow: .4 }));
      if (l > 3) b.add(tor(.3, .025, 4, 12), C.gold, 0, H + .02, 0, { rx: Math.PI / 2 });
    },
    head(b, l) {
      const s = .15 + l * .018;
      b.add(oct(s), C.ice, 0, .02, 0, { s: [1, 1.75, 1], glow: .75 });
      if (l > 1) around(l + 1, .24 + l * .015, (x, z, a) => b.add(oct(.05), 0xd8f6ff, x, .02, z, { s: [1, 1.8, 1], glow: .8 }));
    },
    spin: 1.2,
  },
  arcane: {
    base(b, l, h) {
      const H = h - .3;
      b.add(cyl(.36, .42, .14, 6), 0x4b3f6b, 0, .07).add(cyl(.16, .29, H - .1, 6), 0x7a6aa8, 0, .12 + (H - .1) / 2);
      for (let i = 0; i < l + 1; i++) b.add(cyl(.27 - i * .025, .27 - i * .025, .045, 6), i % 2 ? C.gold : 0x4b3f6b, 0, .3 + i * (H - .4) / (l + 1));
      b.add(cyl(.27, .14, .13, 6), 0x5a4a86, 0, H);
      around(3 + (l > 2), .25, (x, z, a) => b.add(cone(.055, .36 + l * .03, 4), l > 3 ? C.gold : 0x9c8ad0, x, H + .2, z, { ry: a, rx: -.18 }));
      around(3, .24, (x, z, a) => b.add(box(.06, .13, .03), C.violetL, x * .95, H * .55, z * .95, { ry: a, glow: 1 }), .5);
    },
    head(b, l) {
      b.add(ico(.11 + l * .016, 1), C.violet, 0, 0, 0, { glow: .85 }).add(ico(.07 + l * .01), 0xffffff, 0, 0, 0, { glow: 1 });
      b.add(tor(.2 + l * .012, .015, 4, 14), C.gold, 0, 0, 0, { rx: Math.PI / 2 - .35 });
      if (l > 1) b.add(tor(.23 + l * .012, .013, 4, 14), C.violetL, 0, 0, 0, { rx: .5, ry: .6, glow: .6 });
      if (l > 3) around(4, .34, (x, z) => b.add(oct(.045), C.violetL, x, 0, z, { glow: 1 }));
    },
    spin: 1.6,
  },
  foudre: {
    base(b, l, h) {
      const H = h - .16, n = 2 + l;
      b.add(cyl(.38, .43, .14), C.iron, 0, .07).add(cyl(.4, .4, .04), l > 2 ? C.gold : C.copper, 0, .15).add(cyl(.09, .15, H - .1), C.ironL, 0, .12 + (H - .1) / 2);
      for (let i = 0; i < n; i++) { const k = i / (n - 1); b.add(tor(.25 - k * .11, .038, 5, 12), C.copper, 0, .28 + k * (H - .42), 0, { rx: Math.PI / 2 }); }
      around(4, .34, (x, z, a) => b.add(box(.07, .3 + l * .03, .07), C.stoneD, x, .3, z, { ry: a }).add(oct(.05), 0x8ff0ff, x, .5 + l * .03, z, { glow: 1 }), Math.PI / 4);
    },
    head(b, l) {
      b.add(ico(.13 + l * .018, 1), 0x9df4ff, 0, 0, 0, { glow: .8 });
      if (l > 1) b.add(tor(.2 + l * .015, .02, 4, 12), l > 3 ? C.gold : C.copper, 0, 0, 0, { rx: Math.PI / 2 });
      if (l > 2) around(3, .22, (x, z, a) => b.add(cone(.03, .18, 4), C.ironL, x, .1, z, { ry: a, rx: .5 }));
    },
    spin: 2,
  },
  mine: {
    base(b, l) {
      b.add(ico(.42, 1), 0x7c6a5c, 0, .1, -.08, { s: [1, .95, .85] }).add(ico(.26), 0x8f7b69, -.22, .14, -.16).add(ico(.24), 0x6c5c50, .24, .12, -.14);
      b.add(box(.34, .36, .1), C.black, 0, .2, .24).add(box(.07, .42, .12), C.wood, -.18, .21, .27).add(box(.07, .42, .12), C.wood, .18, .21, .27).add(box(.5, .08, .14), C.woodD, 0, .43, .27);
      b.add(box(.22, .12, .16), C.ironL, .0, .11, .38).add(ico(.09), C.gold, 0, .19, .38, { glow: .35 });
      const rnd = i => (Math.sin(i * 91.7) + 1) / 2;
      for (let i = 0; i < l * 4; i++) { const a = i * 2.4, r = .14 + rnd(i) * .24; b.add(oct(.05 + rnd(i + 9) * .035), C.gold, Math.sin(a) * r, .5 - r * .75 + (r < .25 ? .02 : 0), -.08 + Math.cos(a) * r * .7, { glow: .3, ry: i }); }
      if (l > 1) b.add(cyl(.015, .015, .4, 5), C.woodD, .3, .5, -.1).add(box(.17, .11, .02), trim(l), .39, .63, -.1);
      if (l > 3) b.add(box(.56, .05, .18), C.gold, 0, .49, .27);
    },
  },
  forge: {
    base(b, l) {
      b.add(box(.78, .1, .72), C.stoneD, 0, .05).add(box(.56, .36, .44), C.stone, -.06, .27, -.1).add(box(.28, .24, .06), C.fire, -.06, .23, .13, { glow: 1 });
      for (const s of [-1, 1]) b.add(box(.66, .05, .36), l > 3 ? C.gold : 0xb5503a, -.06, .56, -.1 + s * .14, { rx: s * .62 });
      b.add(box(.18, .5 + l * .06, .18), C.stoneD, .24, .45, -.18).add(box(.23, .06, .23), C.stoneL, .24, .72 + l * .03, -.18).add(box(.12, .03, .12), C.fire, .24, .755 + l * .03, -.18, { glow: 1 });
      b.add(box(.12, .13, .1), C.woodD, .22, .16, .24).add(box(.24, .07, .11), C.iron, .22, .26, .24).add(box(.12, .02, .05), C.fire, .22, .305, .24, { glow: 1 });
      if (l > 1) for (const s of [-1, 1]) b.add(box(.03, .34, .1), trim(l), -.06 + s * .3, .3, -.08);
      if (l > 2) around(3, .1, (x, z) => b.add(box(.025, .3, .025), C.ironL, -.3 + x * .4, .25, .24 + z * .3, { rz: x * 2 }));
    },
  },
};

export function towerGeometry(type, level) {
  const m = TOWER_MODELS[type], h = TOWERS[type].h[level - 1], b = new Builder(); m.base(b, level, h);
  let head = null; if (m.head) { const k = new Builder(); m.head(k, level); head = k.build(); }
  return { base: b.build(), head };
}
export const headSpin = type => TOWER_MODELS[type].spin || 0;

// ---------- Monstres (regardent vers +z, pieds à y = 0) ----------
const legs = (b, color, hip, dx, w, zs = [0]) => { for (const z of zs) for (const s of [-1, 1]) b.add(box(w, hip, w * 1.2), color, dx * s, hip / 2, z, { limb: hip * s * (z < 0 ? -1 : 1) }); };
const ENEMY_MODELS = {
  gobelin(b) {
    legs(b, 0x4d7a32, .16, .065, .07);
    b.add(ico(.13), 0x8a5a34, 0, .25, 0, { s: [1, 1.05, .85] }).add(ico(.125), 0x79b84a, 0, .43, .03);
    for (const s of [-1, 1]) b.add(cone(.045, .2, 4), 0x79b84a, .17 * s, .46, 0, { rz: -s * 1.75 }).add(box(.035, .03, .02), 0xfff07a, .05 * s, .455, .135, { glow: 1 }).add(box(.05, .16, .05), 0x79b84a, .15 * s, .25, .05, { rx: -.6 });
    b.add(cone(.03, .09, 4), 0x5e9638, 0, .42, .17, { rx: Math.PI / 2 }).add(cyl(.045, .025, .3, 5), C.woodD, .17, .34, .17, { rx: .9 }).add(cyl(.12, .13, .05, 7), C.red, 0, .19);
  },
  loup(b) {
    legs(b, 0x4b5064, .19, .07, .055, [.15, -.15]);
    b.add(ico(.15), 0x6c7389, 0, .28, .06, { s: [.85, .85, 1.35] }).add(ico(.12), 0x5a6076, 0, .27, -.13, { s: [.85, .85, 1.2] }).add(cone(.13, .2, 6), 0x858da5, 0, .35, .14, { rx: .9 });
    b.add(ico(.1), 0x7a8198, 0, .38, .27).add(box(.07, .06, .13), 0x5a6076, 0, .35, .37).add(cone(.04, .24, 5), 0x858da5, 0, .34, -.33, { rx: -2.1 });
    for (const s of [-1, 1]) b.add(cone(.035, .1, 4), 0x4b5064, .055 * s, .48, .25).add(box(.025, .02, .02), 0xff5a3a, .045 * s, .41, .355, { glow: 1 });
  },
  brute(b) {
    legs(b, 0x7a4a2a, .2, .11, .12);
    b.add(ico(.24), 0xc0703a, 0, .4, 0, { s: [1.1, 1, .85] }).add(cyl(.2, .24, .22, 8), C.ironL, 0, .4, .02).add(box(.2, .05, .03), C.gold, 0, .42, .23);
    b.add(ico(.13), 0xd0804a, 0, .66, .06).add(cyl(.1, .145, .1, 7), C.ironL, 0, .75, .05);
    for (const s of [-1, 1]) b.add(cone(.035, .16, 5), C.bone, .13 * s, .82, .05, { rz: -s * .5 }).add(ico(.12), C.iron, .26 * s, .54, 0).add(cone(.035, .1, 4), C.ironL, .27 * s, .67, 0).add(cyl(.06, .08, .28, 6), 0xc0703a, .3 * s, .36, .06, { rx: -.35 }).add(box(.035, .03, .02), 0xffe06a, .05 * s, .67, .175, { glow: 1 }).add(cone(.018, .07, 4), C.bone, .05 * s, .61, .17);
    b.add(cyl(.05, .035, .5, 6), C.woodD, .32, .42, .3, { rx: 1.2 }).add(ico(.11), C.stoneD, .32, .5, .52);
  },
  gargouille(b) {
    b.add(ico(.13), 0x6d4a9a, 0, .28, 0, { s: [.9, 1, 1.25] }).add(ico(.1), 0x8259b5, 0, .38, .17).add(cone(.04, .3, 5), 0x5a3b82, 0, .24, -.26, { rx: -1.8 });
    for (const s of [-1, 1]) {
      b.add(cone(.03, .13, 4), C.bone, .05 * s, .5, .15, { rz: -s * .3 }).add(box(.03, .025, .02), 0xff6ad0, .04 * s, .4, .255, { glow: 1 }).add(box(.045, .12, .045), 0x5a3b82, .06 * s, .16, -.03);
      b.add(box(.26, .02, .24), 0x9a5fc8, .22 * s, .34, -.02, { limb: 2, ry: s * .15 }).add(box(.22, .018, .15), 0xb67ae0, .44 * s, .345, -.06, { limb: 2, ry: s * .4 });
    }
  },
  chaman(b) {
    legs(b, 0x3e6a4a, .14, .06, .07);
    b.add(cone(.21, .4, 7), 0x3f8f86, 0, .29).add(ico(.11), 0x6fae5a, 0, .48, .03).add(box(.17, .22, .05), C.bone, 0, .5, .13).add(box(.05, .03, .02), 0x6affc0, .045, .53, .16, { glow: 1 }).add(box(.05, .03, .02), 0x6affc0, -.045, .53, .16, { glow: 1 });
    [-.09, 0, .09].forEach((x, i) => b.add(cone(.03, .2, 4), [C.red, C.gold, C.red][i], x, .69, .06, { rz: -x * 3 }));
    b.add(cyl(.017, .017, .66, 5), C.woodD, .22, .36, .1).add(oct(.07), 0x6affc0, .22, .74, .1, { glow: 1 });
  },
  golem(b) {
    legs(b, 0x5d6470, .2, .12, .14);
    b.add(ico(.27), 0x7e8794, 0, .43, 0, { s: [1.05, .95, .85] }).add(ico(.13), 0x929ba8, 0, .69, .08).add(oct(.09), 0x3fd8ff, 0, .45, .2, { glow: 1 });
    for (const s of [-1, 1]) b.add(ico(.14), 0x929ba8, .3 * s, .55, 0).add(box(.13, .28, .14), 0x6b7380, .34 * s, .33, .04).add(ico(.1), 0x7e8794, .34 * s, .17, .06).add(box(.035, .03, .02), 0x3fd8ff, .045 * s, .71, .19, { glow: 1 }).add(box(.09, .03, .02), 0x3fd8ff, .3 * s, .56, .125, { glow: 1, rz: s * .5 });
    b.add(ico(.09), C.leafD, -.1, .68, -.12).add(ico(.07), C.leaf, .13, .64, -.14);
  },
  colosse(b) {
    legs(b, 0x5a2230, .2, .12, .13);
    b.add(ico(.27), 0xa33a42, 0, .44, 0, { s: [1.1, 1, .85] }).add(ico(.14), 0xc04a4e, 0, .71, .1).add(cyl(.25, .28, .1, 8), C.iron, 0, .28).add(oct(.075), C.fire, 0, .3, .26, { glow: 1 });
    for (const s of [-1, 1]) {
      b.add(cone(.05, .26, 5), C.bone, .16 * s, .86, .08, { rz: -s * .75 }).add(cone(.035, .16, 5), C.bone, .27 * s, .97, .08, { rz: s * .2 }).add(box(.04, .03, .02), 0xffd23a, .055 * s, .73, .225, { glow: 1 });
      b.add(ico(.15), C.iron, .3 * s, .6, 0).add(cone(.045, .14, 5), C.gold, .33 * s, .76, 0, { rz: -s * .3 }).add(cyl(.075, .1, .3, 6), 0xa33a42, .35 * s, .4, .07, { rx: -.4 }).add(ico(.095), 0x7a2a34, .35 * s, .24, .14);
    }
    b.add(cyl(.03, .03, .8, 6), C.woodD, .35, .4, .2, { rx: .15 }).add(box(.05, .24, .3), C.ironL, .35, .78, .3).add(box(.055, .26, .05), C.fire, .35, .78, .46, { glow: .8 }).add(box(.42, .4, .03), 0x4a1822, 0, .42, -.22, { rx: .15 });
  },
  dragon(b) {
    b.add(ico(.2, 0), 0xc4342e, 0, .32, 0, { s: [.95, .9, 1.5] }).add(ico(.14), 0xe8a24a, 0, .25, .06, { s: [.8, .7, 1.6] });
    [[.36, .3, .1], [.43, .4, .085], [.5, .48, .08]].forEach(([y, z, r]) => b.add(ico(r), 0xc4342e, 0, y, z));
    b.add(box(.15, .12, .17), 0xd8443a, 0, .55, .58).add(box(.11, .07, .16), 0xa82a26, 0, .52, .71).add(ico(.045), C.fire, 0, .5, .79, { glow: 1 });
    [[.32, -.32, .11], [.3, -.46, .085], [.29, -.58, .06]].forEach(([y, z, r]) => b.add(ico(r), 0xa82a26, 0, y, z));
    b.add(cone(.07, .16, 4), C.gold, 0, .29, -.72, { rx: -1.6 });
    for (let i = 0; i < 5; i++) b.add(cone(.035, .11, 4), C.gold, 0, .52 - Math.abs(i - 1) * .025, .16 - i * .13);
    for (const s of [-1, 1]) {
      b.add(cone(.028, .17, 4), C.bone, .06 * s, .65, .52, { rx: -.9 }).add(box(.03, .03, .03), 0xffe45a, .075 * s, .58, .63, { glow: 1 }).add(box(.06, .14, .07), 0xa82a26, .11 * s, .17, -.1);
      b.add(box(.34, .025, .36), 0xe06a3a, .33 * s, .4, .0, { limb: 2, ry: s * .1 }).add(box(.32, .02, .26), 0xf08a4a, .62 * s, .405, -.05, { limb: 2, ry: s * .3 }).add(box(.68, .035, .04), 0x8f2220, .46 * s, .42, .14, { limb: 2, ry: s * .16 });
    }
  },
};
export function enemyGeometry(type) { const b = new Builder(); ENEMY_MODELS[type](b); return b.build(); }

// ---------- Projectiles, particules ----------
export function propGeometries() {
  const w = 0xffffff, mk = f => { const b = new Builder(); f(b); return b.build(); };
  return {
    // Flèche posée au sol, pointe vers +z : montre le trajet des monstres.
    step: mk(b => b.add(new THREE.ShapeGeometry(new THREE.Shape([[0, .15], [.17, -.07], [.17, -.15], [0, .03], [-.17, -.15], [-.17, -.07]].map(p => new THREE.Vector2(...p)))), w, 0, 0, 0, { rx: -Math.PI / 2, ry: Math.PI, glow: 1 })),
    arrow: mk(b => b.add(box(.02, .02, .26), C.bone).add(cone(.03, .08, 4), C.ironL, 0, 0, .16, { rx: Math.PI / 2 }).add(box(.06, .01, .06), C.red, 0, 0, -.12)),
    ball: mk(b => b.add(ico(.085, 1), C.iron)),
    frost: mk(b => b.add(oct(.07), C.ice, 0, 0, 0, { s: [1, 1, 2], glow: 1 })),
    shard: mk(b => b.add(new THREE.TetrahedronGeometry(.05), w)),
    spark: mk(b => b.add(oct(.04), w, 0, 0, 0, { glow: 1 })),
    puff: mk(b => b.add(ico(.1), w, 0, 0, 0, { glow: .35 })),
    splat: mk(b => {      // flaque irrégulière et gouttes, à plat
      const flat = (cx, cz, r, n, rough) => { for (let i = 0; i < n; i++) { const g = new THREE.BufferGeometry(), R = k => r * (1 - rough + rough * 2 * Math.abs(Math.sin(k % n * 2.7 + cx * 9))), p = k => [cx + Math.sin(k / n * 6.2832) * R(k), 0, cz + Math.cos(k / n * 6.2832) * R(k)]; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([cx, 0, cz, ...p(i), ...p(i + 1)]), 3)); b.add(g, w, 0, 0, 0, { glow: .001 }); } };
      flat(0, 0, .3, 15, .38); [[.42, .1, .07], [-.36, .24, .09], [.1, -.44, .06], [-.3, -.32, .05], [.32, .36, .05]].forEach(([x, z, r]) => flat(x, z, r, 6, .2));
    }),
    bones: mk(b => {
      b.add(ico(.075), C.bone, .16, .06, .05).add(box(.07, .04, .05), C.bone, .16, .03, .11).add(box(.02, .022, .012), C.black, .135, .07, .118).add(box(.02, .022, .012), C.black, .185, .07, .118);
      b.add(box(.3, .025, .03), C.bone, -.06, .03, 0, { ry: .3 }); for (let i = 0; i < 3; i++) b.add(tor(.07, .011, 3, 6, Math.PI), C.bone, -.13 + i * .07, .02, .03 - i * .02, { ry: 1.7 });
      b.add(cyl(.014, .014, .2, 4), C.bone, .02, .02, .17, { rz: Math.PI / 2, ry: .7 }).add(cyl(.014, .014, .18, 4), C.bone, -.1, .02, -.15, { rz: Math.PI / 2, ry: -.5 });
    }),
    rubble: mk(b => { for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .06 + i * .03; b.add(ico(.05 + (i * .37 % 1) * .06), i % 2 ? 0x7e8794 : 0x5d6470, Math.sin(a) * r, .04, Math.cos(a) * r, { ry: i }); } b.add(oct(.04), 0x3fa8c8, .05, .08, .02, { glow: .4 }); }),
    beam: mk(b => b.add(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).rotateX(Math.PI / 2), w, 0, 0, .5, { glow: 1 })),
  };
}
