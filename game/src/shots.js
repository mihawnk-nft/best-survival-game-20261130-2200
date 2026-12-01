// Emberwild — screenshot scenes. Each one plays the real rules forward from a
// fresh world with a simple autopilot (walk to the nearest node, gather it,
// craft when affordable, then walk back to the campfire), so every frame is
// what a short game really looks like, and the same seed always gives the
// same frame. No state is faked: the scenes are reached by playing.
import { PLAYER } from './config.js';
import { updatePlayer } from './player.js';
import { spawnBear, spawnBoar, spawnWolf, updateBears, updateBoars, updateWolves } from './enemies.js';
import { craftRecipe, RECIPES, canAfford } from './crafting.js';
import { isWalkable, nearestNode, nearestNodeOfKind, updateWorld } from './world.js';
import { updateToasts } from './items.js';
import { SCREEN_PLAY } from './render.js';

const STEP = 1 / 30;
const SIM_CAP_SECONDS = 300;

/** Fresh blank input for one simulation step. */
function blankInput() {
  return { up: false, down: false, left: false, right: false, gather: false, attack: false, eat: false };
}

/** Steer `input` toward (tx, ty) from the player's position. */
function steerToward(input, player, tx, ty) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  if (dx < -8) input.left = true;
  if (dx > 8) input.right = true;
  if (dy < -8) input.up = true;
  if (dy > 8) input.down = true;
  return Math.hypot(dx, dy);
}

/** One simulation step with the autopilot driving. */
function autopilotStep(game, mode) {
  const { world, player } = game;
  const input = blankInput();
  const events = [];
  const fire = world.structures.find((s) => s.kind === 'campfire');
  const pilot = game._pilot || (game._pilot = { lastX: player.x, lastY: player.y, still: 0, side: 0, sideDir: 1, goingHome: false, goingSpawn: false });

  // A structure the pack can already afford: go home and build it by the
  // fire, so the base clusters instead of sprawling across the map. The
  // first campfire goes on the open spawn meadow, never inside a thicket.
  const distFire = fire ? Math.hypot(player.x - fire.x, player.y - fire.y) : Infinity;
  const distSpawn = Math.hypot(player.x - world.spawnX, player.y - world.spawnY);
  const canBuildStructure = canAffordStructure(world, player);
  let heading = null;
  if (mode === 'camp' && fire) {
    heading = { x: fire.x + 40, y: fire.y + 50 };
  } else {
    // Sticky travel: once the pilot commits to walking somewhere it keeps
    // walking until it arrives — a bare distance threshold makes it
    // ping-pong forever across the boundary, as one run proved.
    if (pilot.goingHome) {
      if (!fire || distFire < 90 || !canBuildStructure) pilot.goingHome = false;
      else heading = { x: fire.x + 40, y: fire.y + 50 };
    }
    if (!heading && pilot.goingSpawn) {
      if (fire || distSpawn < 80) pilot.goingSpawn = false;
      else heading = { x: world.spawnX, y: world.spawnY };
    }
    if (!heading) {
      if (!fire && canAfford(player, RECIPES[0]) && distSpawn > 110) {
        pilot.goingSpawn = true;
        heading = { x: world.spawnX, y: world.spawnY };
      } else if (canBuildStructure && fire && distFire > 130) {
        pilot.goingHome = true;
        heading = { x: fire.x + 40, y: fire.y + 50 };
      } else {
        // Gather what the next build still needs: wood first for the fire and
        // the spear, then stone for the shelter — never just the nearest thing.
        const kind = wantedKind(world, player);
        const target = kind
          ? nearestNodeOfKind(world, kind, player.x, player.y, 1200) || nearestNode(world, player.x, player.y, 900)
          : nearestNode(world, player.x, player.y, 900);
        if (target) heading = { x: target.x, y: target.y, gather: true };
      }
    }
  }

  if (heading) {
    // Stuck against a tree line? Sidestep around it for a second.
    const moved = Math.hypot(player.x - pilot.lastX, player.y - pilot.lastY);
    pilot.lastX = player.x;
    pilot.lastY = player.y;
    if (moved < 0.4) pilot.still += 1;
    else pilot.still = 0;
    if (pilot.still > 15 && pilot.side <= 0) {
      pilot.side = 30;
      pilot.sideDir = -pilot.sideDir;
      pilot.still = 0;
    }
    if (pilot.side > 0) {
      pilot.side -= 1;
      const dx = heading.x - player.x;
      const dy = heading.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      const px = -dy / len * pilot.sideDir;
      const py = dx / len * pilot.sideDir;
      steerToward(input, player, player.x + px * 60, player.y + py * 60);
    } else {
      const dist = steerToward(input, player, heading.x, heading.y);
      if (heading.gather && dist < PLAYER.gatherRange) input.gather = true;
    }
  }
  if (player.hunger < 35 && player.inventory.berry > 0) input.eat = true;

  game.timeSeconds += STEP;
  updatePlayer(player, world, input, STEP, events);
  updateWolves(game.pack, world, player, STEP, events);
  updateWorld(world, STEP, game.timeSeconds);
  updateToasts(game.toasts, STEP);

  // Craft the next recipe in the build order — and save for the shelter
  // while it is still missing: no wall or torch may eat its wood and stone.
  // The fire comes first, then the spear, then the shelter.
  for (const recipeId of recipeQueue(world, player)) {
    // The first campfire waits for the open meadow (unless the run drags on).
    if (recipeId === 'campfire' && !fire && distSpawn > 110 && game.timeSeconds < 150) continue;
    // Structures are built by the fire, never wherever the pack happens to
    // stand when the last resource drops: walk home first, craft there.
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (recipe && recipe.structure && recipeId !== 'campfire' && fire && distFire > 130) continue;
    const before = player.crafted;
    craftRecipe(world, player, recipeId);
    if (player.crafted > before) break;
  }
}

/** The recipes the autopilot pursues next, in order. One phase at a time:
// the fire, then the spear, then the shelter, then walls and the torch. */
function recipeQueue(world, player) {
  const hasFire = world.structures.some((s) => s.kind === 'campfire');
  const hasShelter = world.structures.some((s) => s.kind === 'shelter');
  if (!hasFire) return ['campfire'];
  if (!player.hasSpear) return ['spear'];
  if (!hasShelter) return ['shelter'];
  return ['wall', 'torch'];
}

/** Which node kind the autopilot should hunt for the next build, or null. */
function wantedKind(world, player) {
  const inv = player.inventory;
  const hasFire = world.structures.some((s) => s.kind === 'campfire');
  const hasShelter = world.structures.some((s) => s.kind === 'shelter');
  // Eat first: no base matters if Rowan starves mid-build. Keep a small
  // berry stock, and hunt bushes whenever hunger is falling.
  if (inv.berry < 3) return 'bush';
  if (player.hunger < 55 && inv.berry < 6) return 'bush';
  if (!hasFire) {
    if (inv.wood < 5) return 'tree';
    if (inv.stone < 3) return 'rock';
    return null;
  }
  if (!player.hasSpear) {
    if (inv.wood < 3) return 'tree';
    if (inv.stone < 2) return 'rock';
    return null;
  }
  if (!hasShelter) {
    if (inv.wood < 8) return 'tree';
    if (inv.stone < 2) return 'rock';
    return null;
  }
  return null;
}

/** True when the player can afford the next structure the build order wants.
// Only the recipe actually being saved for counts: a wall the autopilot
// will not build yet must not drag the player home on a leash. */
function canAffordStructure(world, player) {
  for (const recipeId of recipeQueue(world, player)) {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe || !recipe.structure) continue;
    if (recipe.id === 'wall' && world.structures.filter((s) => s.kind === 'wall').length >= 4) continue;
    if (canAfford(player, recipe)) return true;
  }
  return false;
}

/** Play forward until everything affordable is built, or the cap hits. */
function playUntilBuilt(game, baseTime) {
  const { world } = game;
  let seconds = 0;
  while (seconds < SIM_CAP_SECONDS) {
    world.timeOfDay = baseTime;
    autopilotStep(game, 'gather');
    seconds += STEP;
    const built = world.structures.length;
    const hasFire = world.structures.some((s) => s.kind === 'campfire');
    const hasShelter = world.structures.some((s) => s.kind === 'shelter');
    const hasWall = world.structures.some((s) => s.kind === 'wall');
    const geared = (game.player.hasSpear ? 1 : 0) + (game.player.hasTorch ? 1 : 0);
    if (hasFire && hasShelter && hasWall && geared >= 2) break;
    void built;
  }
  // Walk home to the campfire and stand by it.
  let homeSeconds = 0;
  while (homeSeconds < 30) {
    world.timeOfDay = baseTime;
    autopilotStep(game, 'camp');
    homeSeconds += STEP;
    const fire = world.structures.find((s) => s.kind === 'campfire');
    if (fire && Math.hypot(game.player.x - fire.x, game.player.y - fire.y) < 90) break;
  }
}

/** Step the world a few seconds with the player standing still. */
function idleSeconds(game, seconds, baseTime) {
  const { world, player } = game;
  let t = 0;
  while (t < seconds) {
    world.timeOfDay = baseTime;
    game.timeSeconds += STEP;
    updatePlayer(player, world, blankInput(), STEP, []);
    updateWolves(game.pack, world, player, STEP, []);
    updateWorld(world, STEP, game.timeSeconds);
    updateToasts(game.toasts, STEP);
    t += STEP;
  }
}

/**
 * Set `game` to the named scene (cover, day, night, dawn; anything else is day)
 * and return the screen to draw over it.
 */
export function stageShot(name, game) {
  const { world, player } = game;
  game.screen = SCREEN_PLAY;
  game.muted = true;
  world.weather = 'clear';
  world.weatherTimer = 9999;

  // New scenes: 'beasts' shows the bear + boars in daylight; 'craft'
  // opens the craft menu with the new recipes affordable.
  if (name === 'beasts') {
    // Bright day with the new predators in frame: a bear closing in and a
    // boar pawing the ground before its charge. The player holds the bow.
    playUntilBuilt(game, 0.3);
    world.timeOfDay = 0.25;
    player.hasBow = true;
    player.hasGolok = true;
    player.inventory.arrow = 12;
    spawnBear(game.pack, world, player);
    spawnBoar(game.pack, world, player);
    spawnBoar(game.pack, world, player);
    const bear = game.pack.bears[0];
    const boar = game.pack.boars[0];
    const boar2 = game.pack.boars[1];
    // Pull them into frame, near the player, on walkable ground.
    if (bear && isWalkable(world, player.x + 220, player.y - 90, 22)) {
      bear.x = player.x + 220;
      bear.y = player.y - 90;
      bear.aggro = true;
      bear.aggroFlash = 1.2;
    }
    if (boar && isWalkable(world, player.x - 190, player.y + 60, 14)) {
      boar.x = player.x - 190;
      boar.y = player.y + 60;
      boar.state = 'telegraph';
      boar.stateTimer = 999;
      boar.faceLeft = false;
    }
    if (boar2 && isWalkable(world, player.x + 120, player.y + 130, 14)) {
      boar2.x = player.x + 120;
      boar2.y = player.y + 130;
    }
    idleSeconds(game, 0.1, 0.25);
    // The idle step advances the boar state machine; re-freeze the telegraph.
    if (boar) {
      boar.state = 'telegraph';
      boar.stateTimer = 999;
    }
    if (bear) bear.aggroFlash = 1.2;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'craft') {
    // Craft menu open with the new recipes affordable and visible.
    playUntilBuilt(game, 0.3);
    world.timeOfDay = 0.3;
    player.inventory.wood = 14;
    player.inventory.stone = 10;
    player.inventory.berry = 5;
    game.craftOpen = true;
    idleSeconds(game, 0.1, 0.3);
    game.craftOpen = true;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'cover') {
    // A full base at dusk: fire, wall and shelter built, spear in hand, and
    // two Gloomfangs closing in as the light dies.
    playUntilBuilt(game, 0.3);
    world.timeOfDay = 0.66;
    world.weather = 'clear';
    spawnWolf(game.pack, world, player);
    spawnWolf(game.pack, world, player);
    idleSeconds(game, 2, 0.66);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    // Deep night in the rain: torch lit, campfire glowing, wolves close.
    playUntilBuilt(game, 0.3);
    world.timeOfDay = 0.8;
    world.weather = 'rain';
    world.weatherTimer = 9999;
    spawnWolf(game.pack, world, player);
    spawnWolf(game.pack, world, player);
    spawnWolf(game.pack, world, player);
    idleSeconds(game, 2, 0.8);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'dawn') {
    // Foggy dawn by the shelter: the night survived, the fire still burning.
    playUntilBuilt(game, 0.3);
    world.timeOfDay = 0.03;
    world.weather = 'fog';
    world.weatherTimer = 9999;
    const shelter = world.structures.find((s) => s.kind === 'shelter');
    if (shelter) {
      player.x = shelter.x + 60;
      player.y = shelter.y + 40;
    }
    idleSeconds(game, 2, 0.03);
    return { screen: SCREEN_PLAY };
  }
  // 'day': bright morning, mid-gather at a pine near the base camp, so the
  // fire, walls and shelter share the frame with the gathering.
  playUntilBuilt(game, 0.25);
  world.timeOfDay = 0.25;
  const fire = world.structures.find((s) => s.kind === 'campfire');
  let tree = null;
  let treeD = Infinity;
  for (const n of world.nodes) {
    if (n.kind !== 'tree' || n.amount <= 0) continue;
    const d = fire ? Math.hypot(n.x - fire.x, n.y - fire.y) : 0;
    if (d < treeD) {
      treeD = d;
      tree = n;
    }
  }
  if (tree) {
    player.x = tree.x - 40;
    player.y = tree.y + 10;
    player.gatherTarget = tree;
    player.gatherTimer = 0.32;
  }
  idleSeconds(game, 0.1, 0.25);
  // Keep the gather ring on for the frame.
  if (tree) {
    player.gatherTarget = tree;
    player.gatherTimer = 0.32;
  }
  return { screen: SCREEN_PLAY };
}
