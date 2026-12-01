// Emberwild — the player: movement, vitals, gathering and fighting. The player
// owns no drawing; render.js reads these fields.
import { GOLOK, PLAYER } from './config.js';
import { harvestNode, isNight, isWalkable, nearestNode } from './world.js';

/** The player's current melee weapon, best owned first: golok, spear, axe.
 * Returns {damage, cooldown, arc, range} for the swing. */
export function playerAttackStats(player) {
  if (player.hasGolok) {
    return { damage: GOLOK.damage, cooldown: GOLOK.attackCooldown, arc: GOLOK.attackArc, range: GOLOK.attackRange };
  }
  if (player.hasSpear) {
    return { damage: PLAYER.spearDamage, cooldown: PLAYER.attackCooldown, arc: PLAYER.attackArc, range: PLAYER.attackRange };
  }
  return { damage: PLAYER.attackDamage, cooldown: PLAYER.attackCooldown, arc: PLAYER.attackArc, range: PLAYER.attackRange };
}

/** A fresh player standing at the world's spawn meadow. */
export function createPlayer(world) {
  return {
    x: world.spawnX,
    y: world.spawnY,
    vx: 0,
    vy: 0,
    facing: 1, // -1 left, 1 right
    moving: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    inventory: { wood: 0, stone: 0, berry: 0, meat: 0, fang: 0, arrow: 0 },
    hasSpear: false,
    hasTorch: false,
    hasBow: false,
    hasGolok: false,
    /** Last movement direction: the bow shoots this way. */
    aimX: 1,
    aimY: 0,
    shootCooldown: 0,
    attackTimer: 0,
    attackCooldown: 0,
    gatherTimer: 0,
    gatherTarget: null,
    hurtTimer: 0,
    dead: false,
    daysSurvived: 0,
    kills: 0,
    gathered: 0,
    crafted: 0,
  };
}

/**
 * Step the player one frame. `input` carries the held keys; `events` is filled
 * with {type, ...} records the sound and UI layers consume (chop, pickup, hit,
 * hurt, eat, craft, die).
 */
export function updatePlayer(player, world, input, dt, events) {
  if (player.dead) return;

  // --- movement ---
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const moving = mx !== 0 || my !== 0;
  player.moving = moving;
  if (moving) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
    player.aimX = mx;
    player.aimY = my;
    const speed = PLAYER.speed * (player.hunger <= 0 ? 0.7 : 1);
    const nx = player.x + mx * speed * dt;
    const ny = player.y + my * speed * dt;
    if (isWalkable(world, nx, player.y, PLAYER.radius)) player.x = nx;
    if (isWalkable(world, player.x, ny, PLAYER.radius)) player.y = ny;
  }

  // --- vitals ---
  const night = isNight(world);
  player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt - (night ? PLAYER.nightHungerDrain : 0) * dt);
  if (player.hunger <= 0) {
    player.health -= PLAYER.starveDamage * dt;
    events.push({ type: 'starve' });
  }
  const nearFire = world.structures.some((s) => s.kind === 'campfire' && s.lit && Math.hypot(s.x - player.x, s.y - player.y) < 180);
  const inShelter = world.structures.some((s) => s.kind === 'shelter' && Math.hypot(s.x - player.x, s.y - player.y) < 90);
  // The day sun warms you back up; rain chills; night bites.
  const warmthDelta = nearFire || inShelter ? 22 : night ? -6 : world.weather === 'rain' ? -3 : 2.5;
  player.warmth = Math.max(0, Math.min(PLAYER.maxWarmth, player.warmth + warmthDelta * dt));
  if (player.warmth <= 0) player.health -= 1.5 * dt;
  if (nearFire && player.health < PLAYER.maxHealth) player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.firesideHeal * dt);
  else if (player.hunger > 40 && player.warmth > 40 && player.health < PLAYER.maxHealth) {
    player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.restHeal * dt);
  }
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
    events.push({ type: 'die' });
    return;
  }

  // --- gathering (hold E near a node) ---
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.attackTimer = Math.max(0, player.attackTimer - dt);
  player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  const target = nearestNode(world, player.x, player.y, PLAYER.gatherRange + 14);
  player.gatherTarget = target;
  if (input.gather && target) {
    player.gatherTimer += dt;
    if (player.gatherTimer >= PLAYER.gatherSeconds) {
      player.gatherTimer = 0;
      const got = harvestNode(world, target);
      if (got) {
        player.inventory[got.resource] += got.amount;
        player.gathered += 1;
        events.push({ type: 'gather', label: got.label, resource: got.resource, x: target.x, y: target.y });
      }
    }
  } else {
    player.gatherTimer = 0;
  }

  // --- attack (F): a swing with the best melee owned (golok > spear > axe) ---
  const stats = playerAttackStats(player);
  if (input.attack && player.attackCooldown <= 0) {
    player.attackCooldown = stats.cooldown;
    player.attackTimer = 0.22;
    events.push({ type: 'swing' });
  }

  // --- eat (Q): meat first (the better food), then berries ---
  if (input.eat && player.hunger < PLAYER.maxHunger) {
    if (player.inventory.meat > 0) {
      player.inventory.meat -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 45);
      player.health = Math.min(PLAYER.maxHealth, player.health + 8);
      events.push({ type: 'eatMeat' });
    } else if (player.inventory.berry > 0) {
      player.inventory.berry -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 22);
      player.health = Math.min(PLAYER.maxHealth, player.health + 4);
      events.push({ type: 'eat' });
    }
  }
  player.shootCooldown = Math.max(0, player.shootCooldown - dt);
}

/** Hurt the player; returns true when the hit landed (not during hurt frames). */
export function hurtPlayer(player, damage, events) {
  if (player.dead || player.hurtTimer > 0) return false;
  player.health -= damage;
  player.hurtTimer = 0.6;
  events.push({ type: 'hurt', damage });
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
    events.push({ type: 'die' });
  }
  return true;
}

/** The player's current melee damage (golok 1.5, spear 2, axe 1). */
export function playerDamage(player) {
  return playerAttackStats(player).damage;
}
