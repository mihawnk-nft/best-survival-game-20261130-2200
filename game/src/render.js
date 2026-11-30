// Emberwild — world rendering: terrain, nodes, structures, the player, the
// wolves, weather and the day/night light. Pure canvas drawing, no assets.
import { COLORS, VIEW, WORLD } from './config.js';
import { TILE_DIRT, TILE_FOREST, TILE_GRASS, TILE_SAND, TILE_WATER, daylight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSE = 'pause';

/** Clamp the camera so it follows the player without leaving the world. */
export function cameraFor(player) {
  const worldW = WORLD.tilesX * WORLD.tile;
  const worldH = WORLD.tilesY * WORLD.tile;
  // Whole pixels only: fractional camera offsets smear 1px seams between tiles.
  const x = Math.round(Math.max(0, Math.min(worldW - VIEW.width, player.x - VIEW.width / 2)));
  const y = Math.round(Math.max(0, Math.min(worldH - VIEW.height, player.y - VIEW.height / 2)));
  return { x, y };
}

function skyFor(daylightValue) {
  // Blend day blue into night indigo as the light fades.
  const day = [135, 206, 235];
  const night = [16, 22, 48];
  const t = daylightValue;
  return 'rgb(' + Math.round(night[0] + (day[0] - night[0]) * t) + ',' + Math.round(night[1] + (day[1] - night[1]) * t) + ',' + Math.round(night[2] + (day[2] - night[2]) * t) + ')';
}

function drawTile(ctx, tile, x, y, t, timeSeconds) {
  const s = WORLD.tile;
  if (tile === TILE_WATER) {
    ctx.fillStyle = COLORS.water;
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = COLORS.waterDeep;
    const wob = Math.sin(timeSeconds * 1.4 + (x + y) * 0.05) * 3;
    ctx.fillRect(x + 8, y + 14 + wob, 20, 3);
    ctx.fillRect(x + 24, y + 30 - wob, 16, 3);
    return;
  }
  if (tile === TILE_SAND) {
    ctx.fillStyle = COLORS.sand;
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(x + 10, y + 12, 6, 4);
    ctx.fillRect(x + 30, y + 28, 6, 4);
    return;
  }
  if (tile === TILE_DIRT) {
    ctx.fillStyle = COLORS.dirt;
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x + 6, y + 20, 10, 5);
    ctx.fillRect(x + 28, y + 8, 8, 5);
    return;
  }
  // Grass, with a darker forest floor under the pines.
  ctx.fillStyle = tile === TILE_FOREST ? COLORS.grassDark : COLORS.grassLight;
  ctx.fillRect(x, y, s, s);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(x + ((t * 7) % 40), y + ((t * 13) % 36), 5, 3);
  ctx.fillRect(x + ((t * 11 + 20) % 40), y + ((t * 5 + 14) % 36), 4, 3);
  if (tile === TILE_FOREST) {
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y + s - 4, s, 4);
  }
}

function drawTree(ctx, node, timeSeconds) {
  const sway = Math.sin(timeSeconds * 1.2 + node.sway) * 2.5;
  const x = node.x + sway;
  const y = node.y;
  const health = node.amount / node.maxAmount;
  ctx.fillStyle = COLORS.trunk;
  ctx.fillRect(x - 5, y - 6, 10, 26);
  ctx.fillStyle = COLORS.pineDark;
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 2);
  ctx.lineTo(x, y - 52);
  ctx.lineTo(x + 26, y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.pine;
  ctx.beginPath();
  ctx.moveTo(x - 20, y - 12);
  ctx.lineTo(x, y - 58);
  ctx.lineTo(x + 20, y - 12);
  ctx.closePath();
  ctx.fill();
  if (health < 1) {
    // A half-felled tree leans and thins.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x - 20, y - 30, 40, 4);
  }
}

function drawRock(ctx, node) {
  const x = node.x;
  const y = node.y;
  ctx.fillStyle = COLORS.rockDark;
  ctx.beginPath();
  ctx.moveTo(x - 22, y + 10);
  ctx.lineTo(x - 14, y - 16);
  ctx.lineTo(x + 12, y - 18);
  ctx.lineTo(x + 22, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.rock;
  ctx.beginPath();
  ctx.moveTo(x - 16, y + 8);
  ctx.lineTo(x - 10, y - 10);
  ctx.lineTo(x + 10, y - 12);
  ctx.lineTo(x + 16, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x - 8, y - 8, 8, 3);
}

function drawBush(ctx, node, timeSeconds) {
  const x = node.x;
  const y = node.y;
  ctx.fillStyle = COLORS.berryBush;
  ctx.beginPath();
  ctx.arc(x - 10, y + 2, 13, 0, Math.PI * 2);
  ctx.arc(x + 10, y + 2, 13, 0, Math.PI * 2);
  ctx.arc(x, y - 8, 14, 0, Math.PI * 2);
  ctx.fill();
  if (node.amount > 0) {
    const bob = Math.sin(timeSeconds * 2 + node.sway) * 1.5;
    ctx.fillStyle = COLORS.berry;
    for (let i = 0; i < node.amount; i += 1) {
      const bx = x - 12 + i * 8;
      ctx.beginPath();
      ctx.arc(bx, y - 4 + bob + (i % 2) * 6, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCampfire(ctx, s, timeSeconds) {
  const flick = Math.sin(timeSeconds * 9 + s.x) * 2 + Math.sin(timeSeconds * 13.7) * 1.5;
  ctx.fillStyle = '#5a5a60';
  ctx.beginPath();
  ctx.arc(s.x, s.y + 6, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#77777e';
  ctx.beginPath();
  ctx.arc(s.x - 6, s.y + 4, 8, 0, Math.PI * 2);
  ctx.arc(s.x + 7, s.y + 5, 7, 0, Math.PI * 2);
  ctx.fill();
  // Crossed logs.
  ctx.strokeStyle = COLORS.trunk;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 8);
  ctx.lineTo(s.x + 12, s.y - 2);
  ctx.moveTo(s.x + 12, s.y + 8);
  ctx.lineTo(s.x - 12, s.y - 2);
  ctx.stroke();
  if (s.lit) {
    ctx.fillStyle = COLORS.fireEdge;
    ctx.beginPath();
    ctx.moveTo(s.x - 11, s.y + 2);
    ctx.quadraticCurveTo(s.x - 8, s.y - 26 - flick, s.x, s.y - 30 - flick);
    ctx.quadraticCurveTo(s.x + 8, s.y - 26 - flick, s.x + 11, s.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.fireMid;
    ctx.beginPath();
    ctx.moveTo(s.x - 7, s.y + 2);
    ctx.quadraticCurveTo(s.x - 5, s.y - 18 - flick, s.x, s.y - 21 - flick);
    ctx.quadraticCurveTo(s.x + 5, s.y - 18 - flick, s.x + 7, s.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.fireCore;
    ctx.beginPath();
    ctx.moveTo(s.x - 4, s.y + 2);
    ctx.quadraticCurveTo(s.x - 3, s.y - 10 - flick, s.x, s.y - 12 - flick);
    ctx.quadraticCurveTo(s.x + 3, s.y - 10 - flick, s.x + 4, s.y + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWall(ctx, s) {
  ctx.fillStyle = '#8a5f33';
  ctx.fillRect(s.x - 22, s.y - 18, 44, 34);
  ctx.fillStyle = '#a4713a';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(s.x - 20 + i * 11, s.y - 16, 7, 30);
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(s.x - 22, s.y - 20, 44, 5);
}

function drawShelter(ctx, s) {
  ctx.fillStyle = '#7a5c38';
  ctx.fillRect(s.x - 34, s.y - 6, 68, 22);
  ctx.fillStyle = COLORS.pine;
  ctx.beginPath();
  ctx.moveTo(s.x - 40, s.y - 4);
  ctx.lineTo(s.x, s.y - 42);
  ctx.lineTo(s.x + 40, s.y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.pineDark;
  ctx.beginPath();
  ctx.moveTo(s.x - 30, s.y - 6);
  ctx.lineTo(s.x, s.y - 34);
  ctx.lineTo(s.x + 30, s.y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.fillRect(s.x - 10, s.y - 6, 20, 16);
}

function drawPlayer(ctx, player, timeSeconds) {
  const x = player.x;
  const y = player.y;
  const bob = player.moving ? Math.sin(timeSeconds * 11) * 2.5 : Math.sin(timeSeconds * 2) * 1;
  const blink = player.hurtTimer > 0 && Math.floor(timeSeconds * 14) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.fillStyle = '#3a3f4a';
  const legSwing = player.moving ? Math.sin(timeSeconds * 11) * 5 : 0;
  ctx.fillRect(x - 9, y + 4 + legSwing * 0.3, 7, 12);
  ctx.fillRect(x + 2, y + 4 - legSwing * 0.3, 7, 12);
  // Coat.
  ctx.fillStyle = COLORS.playerCoat;
  ctx.fillRect(x - 12, y - 12 + bob, 24, 18);
  ctx.fillStyle = '#a85420';
  ctx.fillRect(x - 12, y + 2 + bob, 24, 4);
  // Head + hat.
  ctx.fillStyle = COLORS.playerSkin;
  ctx.beginPath();
  ctx.arc(x, y - 20 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d3a1a';
  ctx.fillRect(x - 11, y - 30 + bob, 22, 5);
  ctx.fillRect(x - 7, y - 38 + bob, 14, 9);
  // Spear in hand when crafted; axe otherwise.
  ctx.save();
  ctx.translate(x + player.facing * 14, y - 6 + bob);
  ctx.rotate(player.facing * 0.5 + (player.attackTimer > 0 ? -1.1 * player.facing : 0));
  ctx.strokeStyle = '#8a5f33';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(0, -20);
  ctx.stroke();
  ctx.fillStyle = '#d8d8de';
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.lineTo(-4, -18);
  ctx.lineTo(4, -18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawWolf(ctx, wolf, timeSeconds) {
  const x = wolf.x;
  const y = wolf.y;
  const run = Math.sin(timeSeconds * 12 + wolf.phase) * 3;
  const blink = wolf.hurtTimer > 0 && Math.floor(timeSeconds * 16) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.5;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body, low and prowling.
  ctx.fillStyle = COLORS.wolfFur;
  ctx.beginPath();
  ctx.ellipse(x, y + 2 + run * 0.3, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head + snout, facing the player.
  const dir = wolf.faceLeft ? -1 : 1;
  ctx.beginPath();
  ctx.arc(x + dir * 18, y - 4 + run * 0.3, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a3a46';
  ctx.beginPath();
  ctx.moveTo(x + dir * 14, y - 12);
  ctx.lineTo(x + dir * 18, y - 20);
  ctx.lineTo(x + dir * 22, y - 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.wolfFur;
  ctx.beginPath();
  ctx.moveTo(x + dir * 26, y - 6);
  ctx.lineTo(x + dir * 34, y - 2);
  ctx.lineTo(x + dir * 26, y + 1);
  ctx.closePath();
  ctx.fill();
  // Glowing eyes.
  ctx.fillStyle = COLORS.wolfEye;
  ctx.beginPath();
  ctx.arc(x + dir * 20, y - 7 + run * 0.3, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#3a3a46';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - dir * 18, y);
  ctx.quadraticCurveTo(x - dir * 30, y - 6, x - dir * 32, y + 4);
  ctx.stroke();
  // Legs.
  ctx.strokeStyle = '#3a3a46';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 8);
  ctx.lineTo(x - 12 + run, y + 14);
  ctx.moveTo(x + 12, y + 8);
  ctx.lineTo(x + 12 - run, y + 14);
  ctx.stroke();
  ctx.restore();
}

function drawRain(ctx, drops, camera) {
  ctx.strokeStyle = 'rgba(174,194,224,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const d of drops) {
    const sx = d.x - camera.x;
    const sy = d.y - camera.y;
    if (sx < -20 || sx > VIEW.width + 20 || sy < -20 || sy > VIEW.height + 20) continue;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 3, sy + 18);
  }
  ctx.stroke();
}

/** One reusable offscreen canvas for the night layer, so the light holes are
 * punched out of the dark layer alone — never out of the world beneath it. */
let nightCanvas = null;
function nightLayer() {
  if (!nightCanvas) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = VIEW.width;
    nightCanvas.height = VIEW.height;
  }
  return nightCanvas;
}

function drawNightOverlay(ctx, world, player, camera, timeSeconds) {
  const light = daylight(world);
  if (light >= 0.98) return;
  const darkness = 1 - light;
  const layer = nightLayer();
  const lctx = layer.getContext('2d');
  lctx.clearRect(0, 0, VIEW.width, VIEW.height);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = 'rgba(8,10,32,' + (darkness * 0.72).toFixed(3) + ')';
  lctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Cut warm light holes around the player, the torch and every campfire.
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, radius) => {
    const sx = wx - camera.x;
    const sy = wy - camera.y;
    const g = lctx.createRadialGradient(sx, sy, 10, sx, sy, radius);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, radius, 0, Math.PI * 2);
    lctx.fill();
  };
  hole(player.x, player.y, player.hasTorch ? 200 : 130);
  for (const s of world.structures) {
    if (s.kind === 'campfire' && s.lit) hole(s.x, s.y, 230 + Math.sin(timeSeconds * 6) * 12);
  }
  ctx.drawImage(layer, 0, 0);
  // Warm tint over the lit areas.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of world.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const sx = s.x - camera.x;
    const sy = s.y - camera.y;
    const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, 200);
    g.addColorStop(0, 'rgba(255,150,50,0.20)');
    g.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, 200, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw the whole world for one frame. `game` carries world, player, pack,
 * toasts, gather progress and the running clock.
 */
export function drawWorld(ctx, game) {
  const { world, player, pack, toasts, timeSeconds } = game;
  const camera = cameraFor(player);
  const light = daylight(world);
  ctx.fillStyle = skyFor(light);
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const tile = WORLD.tile;
  const startTx = Math.max(0, Math.floor(camera.x / tile));
  const endTx = Math.min(world.tilesX - 1, Math.floor((camera.x + VIEW.width) / tile));
  const startTy = Math.max(0, Math.floor(camera.y / tile));
  const endTy = Math.min(world.tilesY - 1, Math.floor((camera.y + VIEW.height) / tile));
  for (let ty = startTy; ty <= endTy; ty += 1) {
    for (let tx = startTx; tx <= endTx; tx += 1) {
      drawTile(ctx, world.tileAt(tx, ty), tx * tile - camera.x, ty * tile - camera.y, tx * 31 + ty * 17, timeSeconds);
    }
  }

  // Gather progress ring + prompt over the target node.
  const inView = (x, y) => x > camera.x - 80 && x < camera.x + VIEW.width + 80 && y > camera.y - 80 && y < camera.y + VIEW.height + 80;
  const drawables = [];
  for (const node of world.nodes) {
    if (node.amount > 0 && inView(node.x, node.y)) drawables.push({ y: node.y, draw: () => {
      if (node.kind === 'tree') drawTree(ctx, node, timeSeconds);
      else if (node.kind === 'rock') drawRock(ctx, node);
      else drawBush(ctx, node, timeSeconds);
    } });
  }
  for (const s of world.structures) {
    if (inView(s.x, s.y)) drawables.push({ y: s.y, draw: () => {
      if (s.kind === 'campfire') drawCampfire(ctx, s, timeSeconds);
      else if (s.kind === 'wall') drawWall(ctx, s);
      else drawShelter(ctx, s);
    } });
  }
  for (const w of pack.wolves) {
    if (inView(w.x, w.y)) {
      w.faceLeft = w.x > player.x;
      drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, timeSeconds) });
    }
  }
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, timeSeconds) });
  // Entities live in world coordinates: translate once so every tree, wolf
  // and the player land where the camera says they are.
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  ctx.restore();

  // Embers rising from campfires.
  for (const e of world.embers) {
    const sx = e.x - camera.x;
    const sy = e.y - camera.y;
    if (sx < 0 || sx > VIEW.width || sy < 0 || sy > VIEW.height) continue;
    ctx.fillStyle = 'rgba(255,' + Math.floor(140 + 80 * (e.life / e.maxLife)) + ',40,' + (e.life / e.maxLife).toFixed(2) + ')';
    ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
  }

  // Gather ring over the node being harvested.
  if (player.gatherTarget && player.gatherTimer > 0) {
    const t = player.gatherTarget;
    const sx = t.x - camera.x;
    const sy = t.y - camera.y - 52;
    const p = player.gatherTimer / 0.55;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, sy, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(sx, sy, 13, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
  }

  // Toasts ("+1 Kayu") float up over the world.
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  for (const toast of toasts) {
    const sx = toast.x - camera.x;
    const sy = toast.y - camera.y;
    ctx.globalAlpha = Math.min(1, toast.life / 0.6);
    ctx.fillStyle = toast.color;
    ctx.fillText(toast.text, sx, sy);
  }
  ctx.globalAlpha = 1;

  // Night darkness + firelight, then rain and fog on top.
  drawNightOverlay(ctx, world, player, camera, timeSeconds);
  if (world.weather === 'rain') drawRain(ctx, world.rainDrops, camera);
  if (world.weather === 'fog') {
    // Soft drifting fog: a pale wash plus one slow band with feathered edges.
    ctx.fillStyle = 'rgba(200,205,215,0.14)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const fx = (Math.sin(timeSeconds * 0.11) * 0.5 + 0.5) * VIEW.width;
    const fg = ctx.createLinearGradient(fx - 320, 0, fx + 320, 0);
    fg.addColorStop(0, 'rgba(200,205,215,0)');
    fg.addColorStop(0.5, 'rgba(200,205,215,0.14)');
    fg.addColorStop(1, 'rgba(200,205,215,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 320, 0, 640, VIEW.height);
  }
}
