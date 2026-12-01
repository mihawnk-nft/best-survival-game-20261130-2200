// Emberwild — the world: terrain tiles, harvestable nodes, the lake, and the
// structures the player builds. Generated once per seed; nothing here draws.
import { WORLD, RESOURCES } from './config.js';
import { fbmNoise, mulberry32, randInt } from './random.js';

export const TILE_GRASS = 0;
export const TILE_FOREST = 1;
export const TILE_DIRT = 2;
export const TILE_WATER = 3;
export const TILE_SAND = 4;

export const NODE_TREE = 'tree';
export const NODE_ROCK = 'rock';
export const NODE_BUSH = 'bush';

export const STRUCTURE_CAMPFIRE = 'campfire';
export const STRUCTURE_WALL = 'wall';
export const STRUCTURE_SHELTER = 'shelter';

/**
 * Build a fresh world for `seed`. Returns the world object the rest of the game
 * reads and mutates: tiles, nodes, structures, weather and the clock.
 */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  // Two decorrelated fBm fields (procedural-gen): elevation decides forest,
  // moisture decides the grass shade variant — never the same field twice.
  const elev = fbmNoise(seed ^ 0x9e3779b9);
  const moist = fbmNoise(seed ^ 0x51ab3c7d);
  const tilesX = WORLD.tilesX;
  const tilesY = WORLD.tilesY;
  const tiles = new Uint8Array(tilesX * tilesY);
  const tileVar = new Uint8Array(tilesX * tilesY);
  const nodes = [];
  const structures = [];

  // Terrain: forest patches where the elevation fBm is high (redistributed
  // with pow() so valleys stay open meadow), a lake in the south-west,
  // sand ringing the water, dirt patches worn through the middle.
  const lakeCx = tilesX * 0.22;
  const lakeCy = tilesY * 0.72;
  const lakeRx = tilesX * 0.16;
  const lakeRy = tilesY * 0.13;
  for (let y = 0; y < tilesY; y += 1) {
    for (let x = 0; x < tilesX; x += 1) {
      const e = Math.pow(elev(x * 0.055, y * 0.055), 1.35);
      const m = moist(x * 0.13 + 13.7, y * 0.13 + 7.3);
      // Per-tile hash jitter breaks the moisture field into speckle instead
      // of wide horizontal bands (deterministic sin-hash, no RNG stream).
      const hj = ((Math.sin(x * 127.1 + y * 311.7) * 43758.5453) % 1 + 1) % 1;
      const dx = (x - lakeCx) / lakeRx;
      const dy = (y - lakeCy) / lakeRy;
      const inLake = dx * dx + dy * dy < 1;
      const nearLake = dx * dx + dy * dy < 1.35;
      let tile = TILE_GRASS;
      if (inLake) tile = TILE_WATER;
      else if (nearLake) tile = TILE_SAND;
      else if (e > 0.60) tile = TILE_FOREST;
      else if (e > 0.56 && rng() < 0.18) tile = TILE_DIRT;
      tiles[y * tilesX + x] = tile;
      // Grass shade variant 0..3 from moisture + hash jitter — smooth
      // regional tint, never blotchy bands.
      tileVar[y * tilesX + x] = tile === TILE_GRASS || tile === TILE_FOREST
        ? Math.min(3, Math.floor(m * 3.2 + hj * 0.8)) : Math.min(3, Math.floor(e * 4));
    }
  }

  // A round dirt clearing at the spawn meadow, centre of the map.
  const spawnTileX = Math.floor(tilesX / 2);
  const spawnTileY = Math.floor(tilesY / 2);
  for (let y = spawnTileY - 3; y <= spawnTileY + 3; y += 1) {
    for (let x = spawnTileX - 3; x <= spawnTileX + 3; x += 1) {
      const dx = x - spawnTileX;
      const dy = y - spawnTileY;
      if (dx * dx + dy * dy > 10) continue;
      if (x >= 0 && y >= 0 && x < tilesX && y < tilesY) tiles[y * tilesX + x] = TILE_DIRT;
    }
  }

  const tileAt = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= tilesX || ty >= tilesY) return TILE_WATER;
    return tiles[ty * tilesX + tx];
  };
  const tileVarAt = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= tilesX || ty >= tilesY) return 0;
    return tileVar[ty * tilesX + tx];
  };
  const walkableTile = (tx, ty) => tileAt(tx, ty) !== TILE_WATER;

  // Scatter harvestable nodes on walkable ground, away from the spawn clearing.
  const tryPlaceNode = (kind, count) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const tx = randInt(rng, 2, tilesX - 3);
      const ty = randInt(rng, 2, tilesY - 3);
      const t = tileAt(tx, ty);
      if (t === TILE_WATER || t === TILE_SAND) continue;
      if (kind === NODE_TREE && t !== TILE_FOREST && rng() < 0.55) continue;
      if (kind === NODE_ROCK && t === TILE_FOREST && rng() < 0.6) continue;
      const px = (tx + 0.5) * WORLD.tile;
      const py = (ty + 0.5) * WORLD.tile;
      const dSpawn = Math.hypot(px - (spawnTileX + 0.5) * WORLD.tile, py - (spawnTileY + 0.5) * WORLD.tile);
      if (dSpawn < 170) continue;
      if (nodes.some((n) => Math.hypot(n.x - px, n.y - py) < 64)) continue;
      nodes.push({
        id: nodes.length,
        kind,
        x: px,
        y: py,
        amount: kind === NODE_TREE ? RESOURCES.treeWood : kind === NODE_ROCK ? RESOURCES.rockStone : RESOURCES.bushBerries,
        maxAmount: kind === NODE_TREE ? RESOURCES.treeWood : kind === NODE_ROCK ? RESOURCES.rockStone : RESOURCES.bushBerries,
        regrowIn: 0,
        sway: rng() * Math.PI * 2,
      });
      placed += 1;
    }
  };
  tryPlaceNode(NODE_TREE, 90);
  tryPlaceNode(NODE_ROCK, 42);
  tryPlaceNode(NODE_BUSH, 38);

  return {
    seed,
    tiles,
    tileVar,
    tileVarAt,
    tilesX,
    tilesY,
    nodes,
    structures,
    spawnX: (spawnTileX + 0.5) * WORLD.tile,
    spawnY: (spawnTileY + 0.5) * WORLD.tile,
    /** Fraction of the day cycle, 0 = dawn, 0.55 = dusk, 1 = next dawn. */
    timeOfDay: 0.08,
    day: 1,
    weather: 'clear',
    weatherTimer: 0,
    rainDrops: [],
    embers: [],
    tileAt,
    walkableTile,
  };
}

/** True when the point (px, py) is on walkable ground and clear of solid things. */
export function isWalkable(world, px, py, radius) {
  const tile = WORLD.tile;
  const minTx = Math.floor((px - radius) / tile);
  const maxTx = Math.floor((px + radius) / tile);
  const minTy = Math.floor((py - radius) / tile);
  const maxTy = Math.floor((py + radius) / tile);
  for (let ty = minTy; ty <= maxTy; ty += 1) {
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      if (!world.walkableTile(tx, ty)) return false;
    }
  }
  for (const node of world.nodes) {
    if (node.amount <= 0) continue;
    if (Math.hypot(node.x - px, node.y - py) < radius + 6) return false;
  }
  for (const s of world.structures) {
    if (s.kind === STRUCTURE_WALL && Math.hypot(s.x - px, s.y - py) < radius + 18) return false;
  }
  return true;
}

/** The nearest harvestable node within `range` of (px, py), or null. */
export function nearestNode(world, px, py, range) {
  return nearestNodeOfKind(world, null, px, py, range);
}

/** The nearest harvestable node of `kind` (or any kind when null) in range. */
export function nearestNodeOfKind(world, kind, px, py, range) {
  let best = null;
  let bestD = range;
  for (const node of world.nodes) {
    if (node.amount <= 0) continue;
    if (kind && node.kind !== kind) continue;
    const d = Math.hypot(node.x - px, node.y - py);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

/** Take one unit from a node; returns what was gathered, or null when empty. */
export function harvestNode(world, node) {
  if (node.amount <= 0) return null;
  node.amount -= 1;
  if (node.amount === 0) node.regrowIn = RESOURCES.regrowSeconds;
  if (node.kind === NODE_TREE) return { resource: 'wood', amount: 1, label: 'Kayu' };
  if (node.kind === NODE_ROCK) return { resource: 'stone', amount: 1, label: 'Batu' };
  return { resource: 'berry', amount: 1, label: 'Beri' };
}

/** Place a built structure at (px, py); returns the structure or null if blocked. */
export function placeStructure(world, kind, px, py) {
  if (!isWalkable(world, px, py, 20)) return null;
  if (world.structures.some((s) => Math.hypot(s.x - px, s.y - py) < 46)) return null;
  const structure = { kind, x: px, y: py, lit: kind === STRUCTURE_CAMPFIRE, builtAt: world.day };
  world.structures.push(structure);
  return structure;
}

/** Advance regrowth timers and ambient particles. */
export function updateWorld(world, dt, timeSeconds) {
  for (const node of world.nodes) {
    if (node.amount === 0 && node.regrowIn > 0) {
      node.regrowIn -= dt;
      if (node.regrowIn <= 0) node.amount = node.maxAmount;
    }
  }
  // Campfire embers drift upward; rain drops fall.
  for (const s of world.structures) {
    if (s.kind !== STRUCTURE_CAMPFIRE || !s.lit) continue;
    if (Math.random() < dt * 14) {
      world.embers.push({ x: s.x + (Math.random() - 0.5) * 22, y: s.y - 6, vy: -28 - Math.random() * 22, life: 0.9 + Math.random() * 0.7, maxLife: 1.6 });
    }
  }
  for (let i = world.embers.length - 1; i >= 0; i -= 1) {
    const e = world.embers[i];
    e.y += e.vy * dt;
    e.x += Math.sin(timeSeconds * 3 + e.life * 9) * 8 * dt;
    e.life -= dt;
    if (e.life <= 0) world.embers.splice(i, 1);
  }
  if (world.weather === 'rain') {
    for (let i = 0; i < 6; i += 1) {
      world.rainDrops.push({ x: Math.random() * 1400, y: -10, vy: 520 + Math.random() * 160, life: 2 });
    }
  }
  for (let i = world.rainDrops.length - 1; i >= 0; i -= 1) {
    const d = world.rainDrops[i];
    d.y += d.vy * dt;
    d.life -= dt;
    if (d.y > 760 || d.life <= 0) world.rainDrops.splice(i, 1);
  }
}

/** Daylight factor 0 (deep night) .. 1 (midday) for the current time of day. */
export function daylight(world) {
  const t = world.timeOfDay;
  if (t < 0.08) return 0.25 + (t / 0.08) * 0.75; // dawn
  if (t < 0.5) return 1; // day
  if (t < 0.62) return 1 - ((t - 0.5) / 0.12) * 0.9; // dusk
  if (t < 0.92) return 0.1; // night
  return 0.1 + ((t - 0.92) / 0.08) * 0.15; // pre-dawn
}

/** True while the sun is down and the Gloomfangs hunt. */
export function isNight(world) {
  return world.timeOfDay >= 0.62 && world.timeOfDay < 0.92;
}

/** Human clock text for the HUD, e.g. "Day 2 — 21:40". */
export function clockText(world) {
  const hours = Math.floor(world.timeOfDay * 24);
  const minutes = Math.floor((world.timeOfDay * 24 - hours) * 60);
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  return 'Day ' + world.day + ' — ' + hh + ':' + mm;
}
