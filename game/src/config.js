// Emberwild — tuning constants. One place for every number the game balances on,
// so a tweak here is a tweak everywhere.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = {
  tilesX: 72,
  tilesY: 72,
  tile: 48,
  seed: 20261130,
};

export const DAY = {
  /** Real seconds for one full day/night cycle. */
  lengthSeconds: 150,
  /** Fraction of the cycle that is daylight (0..1 of the cycle). */
  daylightFraction: 0.55,
  dawnStart: 0.0,
  duskStart: 0.55,
};

export const PLAYER = {
  radius: 15,
  speed: 205,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  /** Hunger lost per second while walking around. */
  hungerDrain: 0.55,
  /** Extra hunger drain at night (cold). */
  nightHungerDrain: 0.35,
  /** Health lost per second while starving. */
  starveDamage: 2.5,
  /** Health regained per second beside a lit campfire. */
  firesideHeal: 3.0,
  /** Health regained per second while full and warm. */
  restHeal: 1.2,
  gatherRange: 64,
  gatherSeconds: 0.55,
  attackRange: 62,
  attackArc: 1.9,
  attackCooldown: 0.42,
  attackDamage: 1,
  spearDamage: 2,
};

export const WOLF = {
  radius: 16,
  speed: 148,
  maxHealth: 3,
  attackRange: 34,
  attackDamage: 9,
  attackCooldown: 1.1,
  /** Wolves only spawn once night has begun, and melt away at dawn. */
  spawnIntervalNight: 7,
  maxAlive: 6,
  /** Wolves keep their distance from a lit campfire. */
  fireRepelRadius: 170,
};

/** Beruang Duskwood: slow, tanky, hits hard. Roams day and night; it only
 * gets curious — and dangerous — when you come close. Drops 2 meat. */
export const BEAR = {
  radius: 22,
  speed: 96,
  wanderSpeed: 34,
  maxHealth: 8,
  attackRange: 40,
  attackDamage: 14,
  attackCooldown: 1.6,
  aggroRange: 230,
  spawnInterval: 26,
  maxAlive: 2,
  /** Bears respect fire, but less than wolves do. */
  fireRepelRadius: 100,
  meatDrop: 2,
};

/** Babi Hutan: fast, day-only, telegraphs a straight-line charge. It paws
 * the ground first (with a warning), then charges — dodge sideways. Drops 1 meat. */
export const BOAR = {
  radius: 14,
  speed: 175,
  wanderSpeed: 62,
  maxHealth: 4,
  attackRange: 30,
  attackDamage: 7,
  attackCooldown: 1.4,
  aggroRange: 250,
  telegraphSeconds: 0.9,
  chargeSpeed: 330,
  chargeSeconds: 0.7,
  recoverSeconds: 0.9,
  spawnInterval: 14,
  maxAlive: 3,
  meatDrop: 1,
};

/** Busur: ranged attacks. Arrows fly straight, cost wood, and hit the first
 * predator in their path. Damage sits between axe (1) and spear (2). */
export const BOW = {
  arrowSpeed: 520,
  arrowRange: 420,
  arrowDamage: 1.5,
  shootCooldown: 0.5,
  arrowsPerCraft: 5,
};

/** Golok: a fast, wide melee blade. Weaker per hit than the spear, but the
 * swing is quicker and covers a much wider arc. */
export const GOLOK = {
  damage: 1.5,
  attackCooldown: 0.28,
  attackArc: 2.6,
  attackRange: 72,
};

export const RESOURCES = {
  treeWood: 3,
  rockStone: 3,
  bushBerries: 4,
  /** Seconds before a harvested node grows back. */
  regrowSeconds: 45,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3 },
  wall: { wood: 4 },
  shelter: { wood: 8, stone: 2 },
  spear: { wood: 3, stone: 2 },
  torch: { wood: 2, berry: 1 },
  bow: { wood: 4, stone: 1 },
  arrows: { wood: 1 },
  golok: { wood: 3, stone: 3 },
};

export const WEATHER = {
  /** Chance per second a clear spell turns rainy. */
  rainStartChance: 0.006,
  /** Chance per second rain stops. */
  rainStopChance: 0.02,
  /** Chance per second fog rolls in at dawn/dusk. */
  fogChance: 0.004,
  fogStopChance: 0.015,
};

export const COLORS = {
  // Forest palette (sprite-design `forest` + `ember` accents). Every material
  // is a 4-step ramp in RAMP below: Deep Shadow -> Base -> Lit -> Specular.
  // Shadows lean cold (blue/violet), highlights lean warm.
  grassLight: '#6fae54',
  grassDark: '#4a7d3c',
  grassDry: '#a3a05c',
  dirt: '#6e4f30',
  water: '#2f6da8',
  waterDeep: '#224f7d',
  sand: '#cdb27e',
  pine: '#2f7a3d',
  pineDark: '#1f5c2b',
  trunk: '#5d3f24',
  rock: '#9a9aa2',
  rockDark: '#66666e',
  berry: '#d6456b',
  berryBush: '#3e7a34',
  playerCoat: '#c96f2e',
  playerSkin: '#e8b98a',
  wolfFur: '#565664',
  wolfEye: '#ffb347',
  bearFur: '#6b4a2f',
  boarHide: '#5c4a3a',
  meat: '#c96a4a',
  fireCore: '#ffe066',
  fireMid: '#ff8c2e',
  fireEdge: '#e2481f',
};

/** 4-step material ramps: [Deep Shadow, Base, Lit, Specular]. */
export const RAMP = {
  grass: ['#33582c', '#5f9e4a', '#8cc168', '#cfe89a'],
  forestFloor: ['#2c4a26', '#40682f', '#5d8a42', '#8fb36a'],
  dirt: ['#4a2f1c', '#6e4f30', '#96703f', '#c49a62'],
  sand: ['#a98f5e', '#cdb27e', '#e3cd9a', '#f4e6bd'],
  water: ['#1d4066', '#2f6da8', '#4d93c9', '#8fc3e8'],
  pine: ['#123f22', '#2f7a3d', '#4da34f', '#8fd07e'],
  trunk: ['#33200f', '#5d3f24', '#7d5a33', '#a67c4e'],
  rock: ['#4a4a52', '#76767e', '#9a9aa2', '#c9c9d1'],
  berryBush: ['#234d22', '#3e7a34', '#5da34b', '#8fc97e'],
  berry: ['#7a1e35', '#c33d5e', '#e86a8a', '#ffb3c4'],
  coat: ['#6e3410', '#c96f2e', '#e08a3e', '#f7b96a'],
  skin: ['#a97a4e', '#e8b98a', '#f5d3a8', '#ffe9c4'],
  wolf: ['#2e2e38', '#565664', '#76768a', '#a8a8bd'],
  bear: ['#2e1d10', '#6b4a2f', '#8a6242', '#b98a5e'],
  boar: ['#2a2019', '#5c4a3a', '#7d6752', '#a98f74'],
  fire: ['#a32c12', '#e2481f', '#ff8c2e', '#ffe066'],
};

export const OUTLINE = '#14101f';

/** 4 grass shades picked per tile from the moisture field (deterministic).
 * Kept close together on purpose: wide lightness gaps read as banding. */
export const GRASS_VARIANTS = ['#63a04d', '#6fae54', '#77b45a', '#699f51'];
