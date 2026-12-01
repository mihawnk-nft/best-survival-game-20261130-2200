// Emberwild — the game itself: the state machine (title / play / pause / over),
// the frame loop, the day clock, the weather, and the wiring between the
// player, the wolves, the sounds and the screens.
import { BOW, DAY, VIEW, WEATHER, WORLD } from './config.js';
import { createWorld, isNight, updateWorld } from './world.js';
import { createPlayer, updatePlayer } from './player.js';
import { createPack, shootArrow, updateArrows, updateBears, updateBoars, updateWolves } from './enemies.js';
import { addToast, createToasts, updateToasts, ITEM_NAMES } from './items.js';
import { craftRecipe } from './crafting.js';
import { playSound, setWeatherSound, unlockAudio } from './audio.js';
import { attachInput, consumeCodeCount, consumeCount, consumePress, createInput, endFrameInput } from './input.js';
import { SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, drawWorld } from './render.js';
import { createFX, fxBurst, fxFeedback, fxUpdate } from './fx.js';
import { drawCraftMenu, drawGameOver, drawHUD, drawPause, drawTitle } from './ui.js';
import { setupTouchControls } from './touch.js';
import { stageShot } from './shots.js';

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_PAUSE };

/** A whole fresh run: world, player, pack, toasts, clock and screen. */
export function createGame(seed) {
  const world = createWorld(seed === undefined ? WORLD.seed : seed);
  return {
    world,
    player: createPlayer(world),
    pack: createPack(),
    toasts: createToasts(),
    timeSeconds: 0,
    screen: SCREEN_TITLE,
    craftOpen: false,
    craftRects: [],
    touchMode: false,
    muted: false,
    message: '',
    messageTimer: 0,
    lastDay: 1,
    wasNight: false,
    fx: createFX(),
  };
}

/** Feed one frame's events into sounds and toasts. */
function handleEvents(game, events) {
  const { player, world } = game;
  for (const event of events) {
    switch (event.type) {
      case 'gather':
        addToast(game.toasts, '+1 ' + event.label, event.x, event.y - 30, '#ffd23e');
        fxBurst(game.fx, event.resource === 'berry' ? 'heal' : 'leaves', event.x, event.y - 10, 0);
        game.fx.trauma = Math.min(1, game.fx.trauma + 0.08);
        if (!game.muted) playSound(event.resource === 'berry' ? 'gather' : 'chop');
        break;
      case 'swing':
        fxBurst(game.fx, 'slash', player.x + player.facing * 40, player.y - 6, player.facing);
        if (!game.muted) playSound('swing');
        break;
      case 'wolfHit':
      case 'bearHit':
      case 'boarHit':
        addToast(game.toasts, 'KENA!', event.x, event.y - 24, '#ff8a7a');
        fxFeedback(game.fx, 'medium', event.x, event.y, player.facing);
        if (!game.muted) playSound('hit');
        break;
      case 'arrowHit':
        addToast(game.toasts, 'KENA!', event.x, event.y - 24, '#ffe066');
        fxBurst(game.fx, 'sparks', event.x, event.y, 0);
        if (!game.muted) playSound('arrowHit');
        break;
      case 'shoot':
        fxBurst(game.fx, 'sparks', event.x, event.y, player.facing);
        if (!game.muted) playSound('shoot');
        break;
      case 'wolfKill':
        addToast(game.toasts, '+1 Taring!', event.x, event.y - 24, '#e8e4d8');
        fxFeedback(game.fx, 'large', event.x, event.y, 0);
        if (!game.muted) playSound('hit');
        break;
      case 'bearKill':
        addToast(game.toasts, '+2 Daging!', event.x, event.y - 24, '#c96a4a');
        fxFeedback(game.fx, 'large', event.x, event.y, 0);
        if (!game.muted) playSound('hit');
        break;
      case 'boarKill':
        addToast(game.toasts, '+1 Daging!', event.x, event.y - 24, '#c96a4a');
        fxFeedback(game.fx, 'large', event.x, event.y, 0);
        if (!game.muted) playSound('hit');
        break;
      case 'bearGrowl':
        game.message = 'Beruang Duskwood menggeram di dekatmu!';
        game.messageTimer = 2.5;
        game.fx.trauma = Math.min(1, game.fx.trauma + 0.1);
        if (!game.muted) playSound('growl');
        break;
      case 'chargeWarn':
        game.message = 'Babi hutan menyerang! Menghindar ke samping!';
        game.messageTimer = 1.6;
        if (!game.muted) playSound('warn');
        break;
      case 'charge':
        if (!game.muted) playSound('charge');
        break;
      case 'hurt':
        fxFeedback(game.fx, 'medium', player.x, player.y - 10, 0);
        game.fx.trauma = Math.min(1, game.fx.trauma + 0.15);
        if (!game.muted) playSound('hurt');
        break;
      case 'howl':
        game.fx.trauma = Math.min(1, game.fx.trauma + 0.1);
        if (!game.muted) playSound('howl');
        break;
      case 'eat':
        addToast(game.toasts, '+Lapar', player.x, player.y - 40, '#8fe388');
        fxBurst(game.fx, 'heal', player.x, player.y - 20, 0);
        if (!game.muted) playSound('eat');
        break;
      case 'eatMeat':
        addToast(game.toasts, '+Daging!', player.x, player.y - 40, '#c96a4a');
        fxBurst(game.fx, 'heal', player.x, player.y - 20, 0);
        if (!game.muted) playSound('eat');
        break;
      case 'die':
        fxFeedback(game.fx, 'large', player.x, player.y, 0);
        if (!game.muted) playSound('die');
        game.screen = SCREEN_OVER;
        break;
      default:
        break;
    }
  }
}

/** Roll the weather forward: rain and fog come and go on their own. */
function updateWeather(game, dt) {
  const world = game.world;
  world.weatherTimer -= dt;
  if (world.weatherTimer > 0) return;
  const roll = Math.random();
  if (world.weather === 'clear') {
    if (roll < WEATHER.rainStartChance * dt) {
      world.weather = 'rain';
      world.weatherTimer = 20 + Math.random() * 25;
    } else if (roll < (WEATHER.rainStartChance + WEATHER.fogChance) * dt) {
      world.weather = 'fog';
      world.weatherTimer = 15 + Math.random() * 15;
    } else {
      world.weatherTimer = 2;
    }
  } else if (world.weather === 'rain') {
    if (roll < WEATHER.rainStopChance * dt) {
      world.weather = 'clear';
      world.weatherTimer = 10 + Math.random() * 20;
    } else {
      world.weatherTimer = 2;
    }
  } else {
    if (roll < WEATHER.fogStopChance * dt) {
      world.weather = 'clear';
      world.weatherTimer = 10 + Math.random() * 20;
    } else {
      world.weatherTimer = 2;
    }
  }
  if (!game.muted) setWeatherSound(world.weather === 'rain');
}

/**
 * Step the simulation one frame. `input` is the live keyboard/mouse state.
 * Pure enough for the screenshot stager to drive it headlessly.
 */
export function stepGame(game, input, dt, realDt) {
  game.timeSeconds += dt;
  const { world, player } = game;
  if (game.fx) fxUpdate(game.fx, dt, realDt === undefined ? dt : realDt);

  if (game.screen === SCREEN_TITLE) {
    // The title floats over a slow dawn pan of the world.
    world.timeOfDay = 0.08 + Math.sin(game.timeSeconds * 0.05) * 0.02;
    updateWorld(world, dt, game.timeSeconds);
    return;
  }
  if (game.screen === SCREEN_PAUSE || game.screen === SCREEN_OVER) return;
  if (game.craftOpen) {
    // The world waits while the player shops the craft menu.
    updateToasts(game.toasts, dt);
    return;
  }

  // Day clock: wrap at midnight, count the day, chime at dawn.
  world.timeOfDay += dt / DAY.lengthSeconds;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
    player.day = world.day;
    player.daysSurvived = world.day - 1;
    if (!game.muted) playSound('dawn');
  }
  if (isNight(world) && !game.wasNight) {
    game.message = 'Malam tiba — Gloomfang berburu!';
    game.messageTimer = 3;
  }
  game.wasNight = isNight(world);
  game.messageTimer = Math.max(0, game.messageTimer - dt);

  updateWeather(game, dt);
  updateWorld(world, dt, game.timeSeconds);
  const events = [];
  updatePlayer(player, world, input, dt, events);
  // Bow (G): loose one arrow along the aim direction.
  if (input.shoot && player.hasBow && player.inventory.arrow > 0 && player.shootCooldown <= 0) {
    player.shootCooldown = BOW.shootCooldown;
    player.inventory.arrow -= 1;
    shootArrow(game.pack, player);
    events.push({ type: 'shoot', x: player.x + player.aimX * 30, y: player.y + player.aimY * 30 });
  }
  updateWolves(game.pack, world, player, dt, events);
  updateBears(game.pack, world, player, dt, events);
  updateBoars(game.pack, world, player, dt, events);
  updateArrows(game.pack, world, player, dt, events);
  updateToasts(game.toasts, dt);
  handleEvents(game, events);
}

/** Try to craft from the menu; show the result as a toast + message. */
function doCraft(game, recipeId) {
  const result = craftRecipe(game.world, game.player, recipeId);
  game.message = result.message;
  game.messageTimer = 2.5;
  if (result.ok) {
    if (game.fx) {
      fxBurst(game.fx, 'sparks', game.player.x, game.player.y - 20, 0);
      game.fx.trauma = Math.min(1, game.fx.trauma + 0.12);
    }
    if (!game.muted) playSound(result.message.includes('dibangun') ? 'fire' : 'craft');
    if (result.x !== undefined) addToast(game.toasts, result.message, result.x, result.y - 30, '#8fe388');
  } else if (!game.muted) {
    playSound('error');
  }
}

/** Draw one frame for the current screen. */
export function drawGame(ctx, game) {
  drawWorld(ctx, game);
  if (game.screen === SCREEN_TITLE) {
    drawTitle(ctx, game);
    return;
  }
  drawHUD(ctx, game);
  if (game.messageTimer > 0 && game.message) {
    ctx.fillStyle = 'rgba(12,14,22,0.72)';
    const w = ctx.measureText(game.message).width + 36;
    ctx.fillRect(VIEW.width / 2 - w / 2, 176, w, 30);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, VIEW.width / 2, 196);
  }
  if (game.craftOpen) game.craftRects = drawCraftMenu(ctx, game);
  if (game.screen === SCREEN_PAUSE) drawPause(ctx);
  if (game.screen === SCREEN_OVER) drawGameOver(ctx, game);
}

/**
 * Boot the game on `canvas`: wire input, start the loop, and honour ?shot=
 * for the screenshot stager (renders one staged frame and stops).
 */
export function startGame(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || WORLD.seed);
  const game = createGame(seed);
  const input = createInput();
  attachInput(input, canvas);
  window.__emberwild = { game, input, ready: false, shot };

  if (shot) {
    // Screenshot mode: stage a real played scene, draw it once, stop.
    game.muted = true;
    stageShot(shot, game);
    drawGame(ctx, game);
    window.__emberwild.ready = true;
    window.__emberwild.screen = game.screen;
    return game;
  }

  // Touch controls live only on touch devices; desktop keeps the keyboard.
  game.touchMode = setupTouchControls(input);

  let last = performance.now();
  function frame(now) {
    const rawDt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // Hit-stop (game-feel): only the rAF loop scales time, never stepGame,
    // so shots.js driving stepGame directly is unaffected. The freeze is
    // measured in real time inside fxUpdate, so it always ends.
    let dt = rawDt;
    if (game.fx && game.fx.hitStop > 0) dt = rawDt * 0.05;

    // Global keys, whatever the screen. (Peek at pressed, never consume: the
    // screen below owns each press.)
    if (consumePress(input, 'mute')) game.muted = !game.muted;
    if (input.mouseClicked || input.pressed.size > 0 || input.pressedCodes.size > 0) {
      unlockAudio();
    }
    // Drain the queued toggles first, so a craft press and a pause press that
    // land in the same frame are both honoured, in order: craft, then pause.
    const pausePresses = consumeCount(input, 'pause');
    const craftPresses = consumeCount(input, 'craft');
    if (game.screen === SCREEN_TITLE) {
      if (consumePress(input, 'confirm') || input.mouseClicked) {
        game.screen = SCREEN_PLAY;
        unlockAudio();
        if (!game.muted) playSound('dawn');
      }
    } else if (game.screen === SCREEN_OVER) {
      if (consumePress(input, 'confirm')) {
        const fresh = createGame(seed);
        Object.assign(game, fresh);
        game.screen = SCREEN_PLAY;
      }
    } else {
      if (game.screen === SCREEN_PLAY && craftPresses % 2 === 1) game.craftOpen = !game.craftOpen;
      // Each queued pause press applies in turn: the first closes the craft
      // menu when it is open, the next actually pauses.
      for (let k = 0; k < pausePresses; k += 1) {
        if (game.craftOpen) game.craftOpen = false;
        else game.screen = game.screen === SCREEN_PAUSE ? SCREEN_PLAY : SCREEN_PAUSE;
      }
      if (game.screen === SCREEN_PLAY && game.craftOpen) {
        // Number keys 1-8 craft; mouse clicks hit the recipe rects.
        const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];
        for (let i = 0; i < digit.length; i += 1) {
          const presses = consumeCodeCount(input, digit[i]);
          for (let k = 0; k < presses; k += 1) {
            const recipe = ['campfire', 'wall', 'shelter', 'spear', 'torch', 'bow', 'arrows', 'golok'][i];
            doCraft(game, recipe);
          }
        }
        if (input.mouseClicked) {
          for (const rect of game.craftRects) {
            if (input.mouseX >= rect.x && input.mouseX <= rect.x + rect.w && input.mouseY >= rect.y && input.mouseY <= rect.y + rect.h) {
              doCraft(game, rect.recipeId);
            }
          }
        }
      }
    }

    // One-shot actions ride the pressed set, not the level flag: a quick
    // keydown+keyup can otherwise come and go between two frames.
    if (consumePress(input, 'attack')) input.attack = true;
    if (consumePress(input, 'shoot')) input.shoot = true;
    if (consumePress(input, 'eat')) input.eat = true;

    stepGame(game, input, dt, rawDt);
    drawGame(ctx, game);
    endFrameInput(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__emberwild.ready = true;
  return game;
}
