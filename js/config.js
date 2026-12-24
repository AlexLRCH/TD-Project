// Réglages du jeu : carte, tours, monstres, vagues. Tout l'équilibrage est ici.
export const COLS = 16, ROWS = 12;
export const TOP = -4;                // première rangée : le labyrinthe est plus long, il ajoute les rangées -4 à -1 au fond

// Le chemin est creusé un étage plus bas que l'herbe où se construisent les tours.
export const FLOOR = -.9;             // hauteur du fond du chemin (l'herbe est à 0)
export const TOWER_SCALE = 1.22;      // grossissement des tours : elles remplissent leur case

// Chemin des monstres, large de deux cases : coins du quadrillage [x, y], de 0 à COLS et de 0 à ROWS.
export const WAYPOINTS = [[0, 10], [6, 10], [6, 6], [2, 6], [2, 2], [10, 2], [10, 10], [14, 10], [14, 3]];
export const LANE = .8;               // largeur sur laquelle les monstres se répartissent

// Cases non constructibles : décor et château.
export const DECOR = {
  tree: [[0, 0], [1, 0], [0, 4], [0, 11], [15, 11], [14, 11], [15, 5], [7, 11]],
  rock: [[6, 0], [4, 11], [15, 8], [0, 7]],
};
// Mode labyrinthe : l'arène, au niveau du chemin. Rectangles de cases [x0, x1, y0, y1], bornes de fin exclues.
// Les monstres sortent du portail (`hall`), en bas au centre, et visent la zone (`zone`), au fond sur toute la largeur.
export const ARENA = { spawn: [8, 10], floor: [1, 15, -3, 11], hall: [7, 9, 9, 11], zone: [1, 15, -3, -1] };
export const RESERVED = [0, 1, 2].flatMap(r => [12, 13, 14, 15].map(c => [c, r]));

export const vertX = x => x - COLS / 2;
export const vertZ = y => y - ROWS / 2;
export const cellX = c => c - (COLS - 1) / 2;
export const cellZ = r => r - (ROWS - 1) / 2;
export const cellKey = (c, r) => (r - TOP) * COLS + c;
export const cellAt = k => [k % COLS, (k / COLS | 0) + TOP];

export const MAX_LEVEL = 4;

// Chaque tableau donne la valeur pour les niveaux 1 à 4. Portée et rayon en cases, cadence en secondes entre deux tirs.
export const TOWERS = {
  archer: {
    name: 'Tour d’archers', short: 'Archers', cost: 50, up: [55, 110, 220], desc: 'Tir rapide, touche les volants',
    attack: 'arrow', dtype: 'phys', air: true, ground: true,
    dmg: [10, 20, 41, 86], range: [2.9, 3.1, 3.3, 3.6], rate: [.75, .68, .6, .52], h: [.86, 1.0, 1.16, 1.34],
  },
  canon: {
    name: 'Bastion à canon', short: 'Canon', cost: 90, up: [100, 190, 370], desc: 'Dégâts de zone, au sol seulement',
    attack: 'ball', dtype: 'phys', air: false, ground: true,
    dmg: [24, 52, 110, 235], range: [2.9, 3.1, 3.3, 3.6], rate: [1.7, 1.6, 1.5, 1.35], splash: [.9, 1, 1.1, 1.3], h: [.62, .7, .8, .92],
  },
  givre: {
    name: 'Tour de givre', short: 'Givre', cost: 70, up: [80, 145, 270], desc: 'Ralentit les monstres',
    attack: 'frost', dtype: 'magic', air: true, ground: true,
    dmg: [7, 15, 32, 68], range: [2.8, 3.0, 3.2, 3.5], rate: [1.15, 1.1, 1.05, .95], splash: [.5, .65, .85, 1.1],
    slow: [.32, .4, .47, .55], slowTime: [1.6, 1.8, 2.1, 2.5], h: [.95, 1.08, 1.22, 1.4],
  },
  arcane: {
    name: 'Flèche des arcanes', short: 'Arcanes', cost: 130, up: [150, 280, 520], desc: 'Longue portée, perce les armures',
    attack: 'beam', dtype: 'magic', air: true, ground: true,
    dmg: [48, 106, 225, 490], range: [3.8, 4.1, 4.4, 4.9], rate: [1.9, 1.8, 1.7, 1.55], h: [1.3, 1.5, 1.7, 1.95],
  },
  foudre: {
    name: 'Pylône de foudre', short: 'Foudre', cost: 150, up: [170, 310, 580], desc: 'L’éclair rebondit sur plusieurs cibles',
    attack: 'chain', dtype: 'magic', air: true, ground: true,
    dmg: [21, 46, 97, 208], range: [3.0, 3.2, 3.4, 3.7], rate: [1.3, 1.25, 1.2, 1.1], chain: [3, 4, 5, 7], h: [1.1, 1.25, 1.42, 1.62],
  },
  mine: {
    name: 'Mine d’or', short: 'Mine', cost: 100, up: [130, 230, 400], desc: 'Rapporte de l’or à chaque vague',
    building: true, income: [22, 50, 98, 178], h: [.6, .65, .7, .75],
  },
  forge: {
    name: 'Forge de guerre', short: 'Forge', cost: 120, up: [150, 260, 460], desc: 'Renforce les tours des 8 cases voisines',
    building: true, aura: [.15, .25, .37, .5], h: [.8, .85, .9, 1],
  },
};
export const TOWER_IDS = Object.keys(TOWERS);
export const maxLevel = def => def.up.length + 1;

// Labyrinthe : au niveau 1, les tours coûtent très peu et frappent faiblement, pour dessiner les premiers virages.
// Le niveau 2 coûte la différence et rend toute leur puissance. Les archers servent de brique : une autre tour peut les remplacer.
const light = (id, cost, dmg, more = {}) => { const t = TOWERS[id]; return { ...t, cost, up: [t.cost + t.up[0] - cost, ...t.up.slice(1)], dmg: [dmg, ...t.dmg.slice(1)], ...more }; };
const LIGHT = {
  ...TOWERS, archer: light('archer', 15, 3.5, { brick: true, up: [100, 130, 250], desc: 'Peu chère : idéale pour tracer les murs' }), canon: light('canon', 30, 9),
  givre: light('givre', 25, 3, { slow: [.2, ...TOWERS.givre.slow.slice(1)] }), arcane: light('arcane', 45, 18), foudre: light('foudre', 50, 8),
};

const { mine: _, ...ARMY } = LIGHT;      // duel : pas de mine, le revenu vient des envois

// Modes de jeu. `v` : version de la carte, pour les sauvegardes ; `top` : première rangée ; `defs` : les tours du mode ; vie des monstres : `hp` au début, `hpEnd` à la vague 20, `fly` pour les volants ; `gold` : or en plus au départ.
export const MAPS = {
  classique: { name: 'Classique', desc: 'Les monstres suivent un sentier, tes tours le dominent.', v: 2, top: 0, base: 0, hp: 1, hpEnd: 1, fly: 1, gold: 0, defs: TOWERS },
  labyrinthe: { name: 'Labyrinthe', desc: 'Bâtis sur le chemin même pour l’allonger, sans jamais le boucher.', maze: true, v: 3, top: TOP, base: FLOOR, hp: .55, hpEnd: 1.25, fly: .36, gold: 60, defs: LIGHT },
  duel: { name: 'Duel', desc: 'Envoie des monstres chez l’adversaire : chacun augmente ton revenu.', maze: true, duel: true, v: 1, top: TOP, base: FLOOR, hp: 1, hpEnd: 1, fly: 1, gold: 60, defs: ARMY },
};
export const mapOf = id => MAPS[id] ? id : 'classique';

export const ENEMIES = {
  gobelin:    { name: 'Gobelins', hp: 1, speed: 1.15, bounty: 5, lives: 1, size: 1, tag: '' },
  loup:       { name: 'Loups', hp: .62, speed: 2.0, bounty: 4, lives: 1, size: 1, tag: 'rapides' },
  brute:      { name: 'Brutes', hp: 3, speed: .8, bounty: 11, lives: 2, size: 1.15, armor: .4, tag: 'blindées' },
  gargouille: { name: 'Gargouilles', hp: .85, speed: 1.35, bounty: 6, lives: 1, size: 1, fly: 1.95, tag: 'volantes' },
  chaman:     { name: 'Chamans', hp: 1.6, speed: 1, bounty: 9, lives: 1, size: 1, heal: .05, tag: 'soigneurs' },
  golem:      { name: 'Golems', hp: 2.8, speed: .85, bounty: 11, lives: 2, size: 1.1, mr: .55, tag: 'résistent à la magie' },
  colosse:    { name: 'Colosse', hp: 12, speed: .6, bounty: 60, lives: 5, size: 1.65, armor: .2, boss: true, tag: 'boss' },
  dragon:     { name: 'Dragon', hp: 12, speed: .72, bounty: 80, lives: 5, size: 1.7, fly: 2.05, mr: .15, boss: true, tag: 'boss volant' },
};

// Vagues : listes de [type, nombre, secondes entre deux].
const WAVES = [
  [['gobelin', 8, 1.1]],
  [['gobelin', 13, .85]],
  [['loup', 12, .7]],
  [['brute', 6, 1.7]],
  [['gobelin', 10, .7], ['colosse', 1, 0]],
  [['gargouille', 12, .9]],
  [['gobelin', 12, .6], ['chaman', 3, 1.4]],
  [['golem', 8, 1.5]],
  [['loup', 22, .45]],
  [['gargouille', 8, .8], ['dragon', 1, 0]],
  [['brute', 10, 1.2], ['chaman', 3, 1.2]],
  [['gobelin', 30, .38]],
  [['golem', 8, 1.2], ['loup', 12, .5]],
  [['gargouille', 20, .6]],
  [['colosse', 2, 6], ['chaman', 4, 1]],
  [['brute', 9, 1], ['golem', 9, 1]],
  [['loup', 34, .32]],
  [['gargouille', 14, .6], ['brute', 10, 1]],
  [['chaman', 7, .9], ['golem', 12, .9]],
  [['colosse', 2, 5], ['gargouille', 12, .6], ['dragon', 2, 6]],
];
export const LAST_WAVE = WAVES.length;

export function waveGroups(n) {
  if (n <= WAVES.length) return WAVES[n - 1];
  // Mode infini : on reprend les vagues 11 à 20, de plus en plus nombreuses.
  const k = n - WAVES.length, base = WAVES[10 + (k - 1) % 10], more = 1 + k * .04;
  return base.map(([t, c, g]) => [t, Math.round(c * more), g / Math.sqrt(more)]);
}
export const waveHp = n => 31 * Math.pow(1.182, n - 1) * (n > LAST_WAVE ? Math.pow(1.05, n - LAST_WAVE) : 1);
export const waveBonus = n => 18 + n * 4;
export const bountyScale = n => 1 + (n - 1) * .055;

export function waveInfo(n) {
  return waveGroups(n).map(([type, count]) => {
    const e = ENEMIES[type];
    return { type, count, name: e.name, tag: e.tag, boss: !!e.boss };
  });
}

// Duel. Toutes les `every` secondes, chacun reçoit son revenu. Tous les `age` secondes, les monstres montent d'un rang : plus de vie (×hp), plus chers et plus rentables (×cost).
// Au rang `storm`, mort subite : à chaque minute les portails envoient aussi un groupe gratuit dans les deux camps, pour qu'une partie finisse toujours.
export const DUEL = { every: 60, income: 100, prep: 60, age: 80, hp: 1.5, cost: 1.18, bounty: .25, gap: .45, crowd: 40, storm: 14 };
// Groupes à envoyer : nombre, prix, revenu gagné par minute, vie par rapport au monstre de base, rang à atteindre.
export const SENDS = {
  gobelin:    { n: 5, cost: 20, income: 5, hp: .55, rank: 0 },
  loup:       { n: 6, cost: 30, income: 7, hp: .75, rank: 0 },
  brute:      { n: 3, cost: 45, income: 10, hp: .7, rank: 1 },
  gargouille: { n: 4, cost: 50, income: 11, hp: .8, rank: 1 },
  chaman:     { n: 4, cost: 70, income: 15, hp: 1, rank: 2 },
  golem:      { n: 4, cost: 90, income: 19, hp: .9, rank: 2 },
  colosse:    { n: 1, cost: 130, income: 26, hp: 1.6, rank: 3 },
  dragon:     { n: 1, cost: 160, income: 31, hp: 1.3, rank: 4 },
};
export const SEND_IDS = Object.keys(SENDS);

export const DIFFICULTY = {
  facile:    { name: 'Facile', hp: .75, gold: 230, lives: 25 },
  normal:    { name: 'Normal', hp: 1, gold: 180, lives: 20 },
  difficile: { name: 'Difficile', hp: 1.14, gold: 170, lives: 15 },
};

export const BREAK_TIME = 22;      // secondes entre deux vagues
export const SELL_RATIO = .75;
export const INTEREST = .02;       // part de l'or en réserve versée à chaque échéance
export const INTEREST_TIME = 15;   // secondes entre deux échéances, dès la première vague
