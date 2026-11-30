// Emberwild — the Gloomfangs: grey, red-eyed night hunters that stalk the player,
// shy away from campfire light, and drop a fang when slain.
import { WOLF, PLAYER } from './config.js';
import { hurtPlayer, playerDamage } from './player.js';
import { isNight, isWalkable } from './world.js';
import { mulberry32, randInt } from './random.js';

/** A fresh, empty pack. */
export function createPack() {
  return { wolves: [], spawnTimer: 4, nextId: 1 };
}

/** Spawn one wolf at the map edge, on walkable ground near the player. */
export function spawnWolf(pack, world, player) {
  const rng = mulberry32((world.seed ^ 0x51ab) + pack.nextId * 7919 + world.day * 131);
  const angle = rng() * Math.PI * 2;
  const dist = 380 + rng() * 140;
  let x = player.x + Math.cos(angle) * dist;
  let y = player.y + Math.sin(angle) * dist;
  x = Math.max(60, Math.min(world.tilesX * 48 - 60, x));
  y = Math.max(60, Math.min(world.tilesY * 48 - 60, y));
  if (!isWalkable(world, x, y, WOLF.radius)) return;
  pack.wolves.push({
    id: pack.nextId,
    x,
    y,
    health: WOLF.maxHealth,
    attackCooldown: 0,
    hurtTimer: 0,
    phase: rng() * Math.PI * 2,
    howled: false,
  });
  pack.nextId += 1;
}

/**
 * Step every wolf: chase the player, keep out of campfire light, bite in range,
 * and take the player's swing. `events` gains howl/hit/kill records.
 */
export function updateWolves(pack, world, player, dt, events) {
  if (isNight(world)) {
    pack.spawnTimer -= dt;
    if (pack.spawnTimer <= 0) {
      pack.spawnTimer = WOLF.spawnIntervalNight;
      if (pack.wolves.length < WOLF.maxAlive) spawnWolf(pack, world, player);
    }
  } else {
    // Dawn breaks the pack: the survivors slink off into the trees.
    pack.spawnTimer = 3;
    for (let i = pack.wolves.length - 1; i >= 0; i -= 1) {
      const w = pack.wolves[i];
      const d = Math.hypot(w.x - player.x, w.y - player.y);
      if (d > 700) pack.wolves.splice(i, 1);
    }
  }

  for (let i = pack.wolves.length - 1; i >= 0; i -= 1) {
    const w = pack.wolves[i];
    w.attackCooldown = Math.max(0, w.attackCooldown - dt);
    w.hurtTimer = Math.max(0, w.hurtTimer - dt);
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    // The player's swing: a short arc in front of the player.
    if (player.attackTimer > 0 && dist < PLAYER.attackRange + WOLF.radius) {
      const facingX = player.facing;
      const toWolfX = nx;
      if (facingX * toWolfX > -0.2 && w.hurtTimer <= 0) {
        w.health -= playerDamage(player);
        w.hurtTimer = 0.35;
        events.push({ type: 'wolfHit', x: w.x, y: w.y });
        if (w.health <= 0) {
          pack.wolves.splice(i, 1);
          player.kills += 1;
          player.inventory.fang += 1;
          events.push({ type: 'wolfKill', x: w.x, y: w.y });
          continue;
        }
      }
    }

    // Campfire light pushes wolves back; otherwise they close in, weaving.
    const fire = world.structures.find((s) => s.kind === 'campfire' && s.lit && Math.hypot(s.x - w.x, s.y - w.y) < WOLF.fireRepelRadius);
    let mx = nx;
    let my = ny;
    if (fire) {
      const fx = w.x - fire.x;
      const fy = w.y - fire.y;
      const fd = Math.hypot(fx, fy) || 1;
      mx = fx / fd;
      my = fy / fd;
    }
    const weave = Math.sin(Date.now() / 700 + w.phase) * 0.35;
    const px = -ny * weave;
    const py = nx * weave;
    const step = WOLF.speed * dt;
    const tryX = w.x + (mx + px) * step;
    const tryY = w.y + (my + py) * step;
    if (isWalkable(world, tryX, w.y, WOLF.radius)) w.x = tryX;
    if (isWalkable(world, w.x, tryY, WOLF.radius)) w.y = tryY;

    if (!w.howled && isNight(world)) {
      w.howled = true;
      events.push({ type: 'howl' });
    }

    // Bite when close enough.
    if (dist < WOLF.attackRange + PLAYER.radius && w.attackCooldown <= 0 && !player.dead) {
      w.attackCooldown = WOLF.attackCooldown;
      hurtPlayer(player, WOLF.attackDamage, events);
    }
  }
}

/** The nearest wolf to (px, py), or null when the pack is empty. */
export function nearestWolf(pack, px, py) {
  let best = null;
  let bestD = Infinity;
  for (const w of pack.wolves) {
    const d = Math.hypot(w.x - px, w.y - py);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}
