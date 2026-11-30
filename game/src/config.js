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
  grassLight: '#6da34a',
  grassDark: '#5a8a3e',
  grassDry: '#8aa34e',
  dirt: '#7a5c38',
  water: '#3f7fb5',
  waterDeep: '#2f6390',
  sand: '#c9b078',
  pine: '#2e6b34',
  pineDark: '#245628',
  trunk: '#6b4a2b',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#c33d5e',
  berryBush: '#3f7a35',
  playerCoat: '#c96f2e',
  playerSkin: '#e8b98a',
  wolfFur: '#4a4a58',
  wolfEye: '#ffb347',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireEdge: '#e2481f',
};
