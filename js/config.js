// Réglages du jeu : carte, tours, monstres, vagues. Tout l'équilibrage est ici.
export const COLS = 16, ROWS = 12;

// Chemin des monstres, en cases [colonne, ligne].
export const WAYPOINTS = [[0, 2], [5, 2], [5, 5], [2, 5], [2, 9], [8, 9], [8, 3], [13, 3], [13, 7], [11, 7], [11, 10], [14, 10]];

// Cases non constructibles : décor, portail, château.
export const DECOR = {
  tree: [[0, 0], [1, 0], [0, 11], [1, 11], [0, 10], [15, 0], [14, 0], [15, 1], [4, 7], [15, 5], [15, 6], [9, 11], [6, 11]],
  rock: [[7, 0], [10, 5], [0, 6], [5, 11]],
};
export const RESERVED = [[0, 1], [0, 3], [14, 9], [15, 9], [15, 10], [14, 11], [15, 11]];

export const cellX = c => c - (COLS - 1) / 2;
export const cellZ = r => r - (ROWS - 1) / 2;
export const cellKey = (c, r) => r * COLS + c;

export const MAX_LEVEL = 4;

// Chaque tableau donne la valeur pour les niveaux 1 à 4. Portée et rayon en cases, cadence en secondes entre deux tirs.
export const TOWERS = {
  archer: {
    name: 'Tour d’archers', short: 'Archers', cost: 50, up: [55, 110, 220], desc: 'Tir rapide, touche les volants',
    attack: 'arrow', dtype: 'phys', air: true, ground: true,
    dmg: [10, 21, 44, 96], range: [2.6, 2.8, 3.0, 3.3], rate: [.75, .68, .6, .52], h: [.86, 1.0, 1.16, 1.34],
  },
  canon: {
    name: 'Bastion à canon', short: 'Canon', cost: 90, up: [100, 190, 370], desc: 'Dégâts de zone, au sol seulement',
    attack: 'ball', dtype: 'phys', air: false, ground: true,
    dmg: [24, 52, 110, 235], range: [2.4, 2.6, 2.8, 3.1], rate: [1.7, 1.6, 1.5, 1.35], splash: [.9, 1, 1.1, 1.3], h: [.62, .7, .8, .92],
  },
  givre: {
    name: 'Tour de givre', short: 'Givre', cost: 70, up: [80, 145, 270], desc: 'Ralentit les monstres',
    attack: 'frost', dtype: 'magic', air: true, ground: true,
    dmg: [7, 15, 32, 68], range: [2.3, 2.5, 2.7, 3.0], rate: [1.15, 1.1, 1.05, .95], splash: [.5, .65, .85, 1.1],
    slow: [.32, .4, .47, .55], slowTime: [1.6, 1.8, 2.1, 2.5], h: [.95, 1.08, 1.22, 1.4],
  },
  arcane: {
    name: 'Flèche des arcanes', short: 'Arcanes', cost: 130, up: [150, 280, 520], desc: 'Longue portée, perce les armures',
    attack: 'beam', dtype: 'magic', air: true, ground: true,
    dmg: [48, 106, 225, 490], range: [3.3, 3.6, 3.9, 4.4], rate: [1.9, 1.8, 1.7, 1.55], h: [1.3, 1.5, 1.7, 1.95],
  },
  foudre: {
    name: 'Pylône de foudre', short: 'Foudre', cost: 150, up: [170, 310, 580], desc: 'L’éclair rebondit sur plusieurs cibles',
    attack: 'chain', dtype: 'magic', air: true, ground: true,
    dmg: [21, 46, 97, 208], range: [2.5, 2.7, 2.9, 3.2], rate: [1.3, 1.25, 1.2, 1.1], chain: [3, 4, 5, 7], h: [1.1, 1.25, 1.42, 1.62],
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

export const ENEMIES = {
  gobelin:    { name: 'Gobelins', hp: 1, speed: 1.15, bounty: 5, lives: 1, size: 1, tag: '' },
  loup:       { name: 'Loups', hp: .62, speed: 2.0, bounty: 4, lives: 1, size: 1, tag: 'rapides' },
  brute:      { name: 'Brutes', hp: 3, speed: .8, bounty: 11, lives: 2, size: 1.15, armor: .4, tag: 'blindées' },
  gargouille: { name: 'Gargouilles', hp: .85, speed: 1.35, bounty: 6, lives: 1, size: 1, fly: 1.15, tag: 'volantes' },
  chaman:     { name: 'Chamans', hp: 1.6, speed: 1, bounty: 9, lives: 1, size: 1, heal: .05, tag: 'soigneurs' },
  golem:      { name: 'Golems', hp: 2.8, speed: .85, bounty: 11, lives: 2, size: 1.1, mr: .55, tag: 'résistent à la magie' },
  colosse:    { name: 'Colosse', hp: 12, speed: .6, bounty: 60, lives: 5, size: 1.9, armor: .2, boss: true, tag: 'boss' },
  dragon:     { name: 'Dragon', hp: 12, speed: .72, bounty: 80, lives: 5, size: 1.7, fly: 1.3, mr: .15, boss: true, tag: 'boss volant' },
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
export const waveHp = n => 30 * Math.pow(1.172, n - 1) * (n > LAST_WAVE ? Math.pow(1.05, n - LAST_WAVE) : 1);
export const waveBonus = n => 18 + n * 4;
export const bountyScale = n => 1 + (n - 1) * .055;

export function waveInfo(n) {
  return waveGroups(n).map(([type, count]) => {
    const e = ENEMIES[type];
    return { type, count, name: e.name, tag: e.tag, boss: !!e.boss };
  });
}

export const DIFFICULTY = {
  facile:    { name: 'Facile', hp: .75, gold: 230, lives: 25 },
  normal:    { name: 'Normal', hp: 1, gold: 180, lives: 20 },
  difficile: { name: 'Difficile', hp: 1.14, gold: 170, lives: 15 },
};

export const BREAK_TIME = 22;      // secondes entre deux vagues
export const SELL_RATIO = .75;
