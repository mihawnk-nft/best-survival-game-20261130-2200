// Emberwild — the predators: Gloomfang wolves (night), Duskwood bears
// (day and night, slow and heavy) and wild boars (day, telegraphed charges).
// All three drop food when slain; the bow's arrows fly here too.
import { BEAR, BOAR, BOW, WOLF, PLAYER } from './config.js';
import { hurtPlayer, playerAttackStats } from './player.js';
import { isNight, isWalkable } from './world.js';
import { mulberry32 } from './random.js';

/** A fresh, empty pack: wolves, bears, boars and the arrows in flight. */
export function createPack() {
  return {
    wolves: [],
    bears: [],
    boars: [],
    arrows: [],
    spawnTimer: 4,
    bearTimer: 10,
    boarTimer: 6,
    nextId: 1,
  };
}

/** A spawn point at the map edge, on walkable ground near the player. */
function spawnPoint(world, player, pack, distMin, distMax) {
  const rng = mulberry32((world.seed ^ 0x51ab) + pack.nextId * 7919 + world.day * 131);
  const angle = rng() * Math.PI * 2;
  const dist = distMin + rng() * (distMax - distMin);
  let x = player.x + Math.cos(angle) * dist;
  let y = player.y + Math.sin(angle) * dist;
  x = Math.max(60, Math.min(world.tilesX * 48 - 60, x));
  y = Math.max(60, Math.min(world.tilesY * 48 - 60, y));
  return { x, y, rng };
}

/** Spawn one wolf at the map edge, on walkable ground near the player. */
export function spawnWolf(pack, world, player) {
  const { x, y, rng } = spawnPoint(world, player, pack, 380, 520);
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

/** Spawn one Duskwood bear. It wanders until the player comes close. */
export function spawnBear(pack, world, player) {
  const { x, y, rng } = spawnPoint(world, player, pack, 420, 560);
  if (!isWalkable(world, x, y, BEAR.radius)) return;
  pack.bears.push({
    id: pack.nextId,
    x,
    y,
    health: BEAR.maxHealth,
    attackCooldown: 0,
    hurtTimer: 0,
    phase: rng() * Math.PI * 2,
    wanderAngle: rng() * Math.PI * 2,
    wanderTimer: 2 + rng() * 2,
    aggro: false,
    growled: false,
    aggroFlash: 0,
  });
  pack.nextId += 1;
}

/** Spawn one wild boar. It wanders by day and charges when approached. */
export function spawnBoar(pack, world, player) {
  const { x, y, rng } = spawnPoint(world, player, pack, 360, 520);
  if (!isWalkable(world, x, y, BOAR.radius)) return;
  pack.boars.push({
    id: pack.nextId,
    x,
    y,
    health: BOAR.maxHealth,
    attackCooldown: 0,
    hurtTimer: 0,
    phase: rng() * Math.PI * 2,
    wanderAngle: rng() * Math.PI * 2,
    wanderTimer: 2 + rng() * 2,
    state: 'wander',
    stateTimer: 0,
    chargeX: 0,
    chargeY: 0,
  });
  pack.nextId += 1;
}

/**
 * One melee swing against `enemy`: the player's arc in front of them.
 * Returns 'hit', 'killed', or null when the swing misses or is on cooldown.
 */
function tryMeleeHit(enemy, radius, player) {
  if (player.attackTimer <= 0 || enemy.hurtTimer > 0) return null;
  const dx = enemy.x - player.x;
  const dy = enemy.y - player.y;
  const dist = Math.hypot(dx, dy) || 1;
  const stats = playerAttackStats(player);
  if (dist >= stats.range + radius) return null;
  // The swing covers `stats.arc` radians around the facing direction.
  if (player.facing * (dx / dist) <= Math.cos(stats.arc)) return null;
  enemy.health -= stats.damage;
  enemy.hurtTimer = 0.35;
  return enemy.health <= 0 ? 'killed' : 'hit';
}

/** Step toward (tx, ty) at `speed`, sliding along blocked ground. */
function moveToward(world, e, radius, tx, ty, speed, dt) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const step = speed * dt;
  const tryX = e.x + (dx / dist) * step;
  const tryY = e.y + (dy / dist) * step;
  if (isWalkable(world, tryX, e.y, radius)) e.x = tryX;
  if (isWalkable(world, e.x, tryY, radius)) e.y = tryY;
}

/** Wander slowly in a drifting direction, turning when blocked or bored. */
function wander(world, e, radius, speed, dt) {
  e.wanderTimer -= dt;
  if (e.wanderTimer <= 0) {
    e.wanderAngle = Math.random() * Math.PI * 2;
    e.wanderTimer = 2 + Math.random() * 2;
  }
  const nx = e.x + Math.cos(e.wanderAngle) * speed * dt;
  const ny = e.y + Math.sin(e.wanderAngle) * speed * dt;
  if (isWalkable(world, nx, e.y, radius)) e.x = nx;
  else e.wanderAngle = Math.random() * Math.PI * 2;
  if (isWalkable(world, e.x, ny, radius)) e.y = ny;
  else e.wanderAngle = Math.random() * Math.PI * 2;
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

    // The player's swing.
    const hit = tryMeleeHit(w, WOLF.radius, player);
    if (hit) {
      events.push({ type: 'wolfHit', x: w.x, y: w.y });
      if (hit === 'killed') {
        pack.wolves.splice(i, 1);
        player.kills += 1;
        player.inventory.fang += 1;
        events.push({ type: 'wolfKill', x: w.x, y: w.y });
        continue;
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

/**
 * Step every bear: wander the forest until the player comes close, then
 * lumber after them. Bears respect campfire light, but less than wolves do.
 */
export function updateBears(pack, world, player, dt, events) {
  pack.bearTimer -= dt;
  if (pack.bearTimer <= 0) {
    pack.bearTimer = BEAR.spawnInterval;
    if (pack.bears.length < BEAR.maxAlive) spawnBear(pack, world, player);
  }

  for (let i = pack.bears.length - 1; i >= 0; i -= 1) {
    const b = pack.bears[i];
    b.attackCooldown = Math.max(0, b.attackCooldown - dt);
    b.hurtTimer = Math.max(0, b.hurtTimer - dt);
    b.aggroFlash = Math.max(0, b.aggroFlash - dt);
    const dist = Math.hypot(player.x - b.x, player.y - b.y);

    const hit = tryMeleeHit(b, BEAR.radius, player);
    if (hit) {
      events.push({ type: 'bearHit', x: b.x, y: b.y });
      if (hit === 'killed') {
        pack.bears.splice(i, 1);
        player.kills += 1;
        player.inventory.meat += BEAR.meatDrop;
        events.push({ type: 'bearKill', x: b.x, y: b.y });
        continue;
      }
    }

    if (!b.aggro && dist < BEAR.aggroRange && !player.dead) {
      b.aggro = true;
      b.aggroFlash = 1.2;
      if (!b.growled) {
        b.growled = true;
        events.push({ type: 'bearGrowl', x: b.x, y: b.y });
      }
    }
    if (b.aggro && dist > BEAR.aggroRange * 2.2) b.aggro = false;

    const fire = world.structures.find((s) => s.kind === 'campfire' && s.lit && Math.hypot(s.x - b.x, s.y - b.y) < BEAR.fireRepelRadius);
    if (fire) {
      moveToward(world, b, BEAR.radius, b.x + (b.x - fire.x), b.y + (b.y - fire.y), BEAR.speed, dt);
    } else if (b.aggro) {
      moveToward(world, b, BEAR.radius, player.x, player.y, BEAR.speed, dt);
    } else {
      wander(world, b, BEAR.radius, BEAR.wanderSpeed, dt);
    }

    // A swipe when close enough — never a one-shot on a full-health player.
    if (dist < BEAR.attackRange + PLAYER.radius && b.attackCooldown <= 0 && !player.dead) {
      b.attackCooldown = BEAR.attackCooldown;
      hurtPlayer(player, BEAR.attackDamage, events);
    }

    // Bears that wandered far off are gone for good.
    if (dist > 950) pack.bears.splice(i, 1);
  }
}

/**
 * Step every boar: wander by day; when the player comes close it paws the
 * ground (a clear warning), then charges in a straight line. At night the
 * boars slip back into the brush.
 */
export function updateBoars(pack, world, player, dt, events) {
  if (!isNight(world)) {
    pack.boarTimer -= dt;
    if (pack.boarTimer <= 0) {
      pack.boarTimer = BOAR.spawnInterval;
      if (pack.boars.length < BOAR.maxAlive) spawnBoar(pack, world, player);
    }
  }

  for (let i = pack.boars.length - 1; i >= 0; i -= 1) {
    const b = pack.boars[i];
    b.attackCooldown = Math.max(0, b.attackCooldown - dt);
    b.hurtTimer = Math.max(0, b.hurtTimer - dt);
    const dist = Math.hypot(player.x - b.x, player.y - b.y);

    const hit = tryMeleeHit(b, BOAR.radius, player);
    if (hit) {
      events.push({ type: 'boarHit', x: b.x, y: b.y });
      if (hit === 'killed') {
        pack.boars.splice(i, 1);
        player.kills += 1;
        player.inventory.meat += BOAR.meatDrop;
        events.push({ type: 'boarKill', x: b.x, y: b.y });
        continue;
      }
    }

    if (isNight(world)) {
      // Night: boars flee from the player and vanish into the brush.
      if (dist < 500) moveToward(world, b, BOAR.radius, b.x + (b.x - player.x), b.y + (b.y - player.y), BOAR.speed, dt);
      if (dist > 600) pack.boars.splice(i, 1);
      continue;
    }

    if (b.state === 'wander') {
      wander(world, b, BOAR.radius, BOAR.wanderSpeed, dt);
      if (dist < BOAR.aggroRange && !player.dead) {
        b.state = 'telegraph';
        b.stateTimer = BOAR.telegraphSeconds;
        events.push({ type: 'chargeWarn', x: b.x, y: b.y });
      }
    } else if (b.state === 'telegraph') {
      // Pawing the ground: the warning is the telegraph. Direction locks
      // only when the charge starts, so a sidestep still saves you.
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        const dx = player.x - b.x;
        const dy = player.y - b.y;
        const d = Math.hypot(dx, dy) || 1;
        b.chargeX = dx / d;
        b.chargeY = dy / d;
        b.state = 'charge';
        b.stateTimer = BOAR.chargeSeconds;
        events.push({ type: 'charge', x: b.x, y: b.y });
      }
    } else if (b.state === 'charge') {
      b.stateTimer -= dt;
      const nx = b.x + b.chargeX * BOAR.chargeSpeed * dt;
      const ny = b.y + b.chargeY * BOAR.chargeSpeed * dt;
      const blocked = !isWalkable(world, nx, ny, BOAR.radius);
      if (blocked) {
        b.state = 'recover';
        b.stateTimer = BOAR.recoverSeconds;
      } else {
        b.x = nx;
        b.y = ny;
        if (dist < BOAR.attackRange + PLAYER.radius && b.attackCooldown <= 0 && !player.dead) {
          b.attackCooldown = BOAR.attackCooldown;
          hurtPlayer(player, BOAR.attackDamage, events);
          b.state = 'recover';
          b.stateTimer = BOAR.recoverSeconds;
        } else if (b.stateTimer <= 0) {
          b.state = 'recover';
          b.stateTimer = BOAR.recoverSeconds;
        }
      }
    } else {
      // 'recover': winded and slow after the charge.
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) b.state = 'wander';
    }

    if (dist > 950) pack.boars.splice(i, 1);
  }
}

/** Loose one arrow from the player, flying along the aim direction. */
export function shootArrow(pack, player) {
  pack.arrows.push({
    x: player.x + player.aimX * 26,
    y: player.y - 6 + player.aimY * 26,
    vx: player.aimX * BOW.arrowSpeed,
    vy: player.aimY * BOW.arrowSpeed,
    traveled: 0,
  });
}

/** Step every arrow: fly straight, hit the first predator in the way. */
export function updateArrows(pack, world, player, dt, events) {
  const lists = [
    { list: pack.wolves, radius: WOLF.radius, hit: 'wolfHit', kill: 'wolfKill', drop: () => { player.inventory.fang += 1; } },
    { list: pack.bears, radius: BEAR.radius, hit: 'bearHit', kill: 'bearKill', drop: () => { player.inventory.meat += BEAR.meatDrop; } },
    { list: pack.boars, radius: BOAR.radius, hit: 'boarHit', kill: 'boarKill', drop: () => { player.inventory.meat += BOAR.meatDrop; } },
  ];
  for (let i = pack.arrows.length - 1; i >= 0; i -= 1) {
    const a = pack.arrows[i];
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.traveled += Math.hypot(a.vx, a.vy) * dt;
    let spent = a.traveled >= BOW.arrowRange;
    if (!spent) {
      for (const group of lists) {
        for (let j = group.list.length - 1; j >= 0; j -= 1) {
          const e = group.list[j];
          if (e.hurtTimer > 0) continue;
          if (Math.hypot(e.x - a.x, e.y - a.y) < group.radius + 6) {
            e.health -= BOW.arrowDamage;
            e.hurtTimer = 0.25;
            events.push({ type: 'arrowHit', x: e.x, y: e.y });
            if (e.health <= 0) {
              group.list.splice(j, 1);
              player.kills += 1;
              group.drop();
              events.push({ type: group.kill, x: e.x, y: e.y });
            }
            spent = true;
            break;
          }
        }
        if (spent) break;
      }
    }
    if (spent) pack.arrows.splice(i, 1);
  }
  void world;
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
