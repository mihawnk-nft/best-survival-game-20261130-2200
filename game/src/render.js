// Emberwild — world rendering: terrain, nodes, structures, the player, the
// wolves, weather and the day/night light. Pure canvas drawing, no assets.
// Sprites are SDF-style compositions (sprite-design) pre-rendered once to
// offscreen canvases at boot; tiles use blob autotile edges (codeart2d
// Wang/blob) + bayer2 dither per tile, so no square seams show.
import { BEAR, BOAR, COLORS, GRASS_VARIANTS, OUTLINE, RAMP, VIEW, WORLD } from './config.js';
import { TILE_DIRT, TILE_FOREST, TILE_GRASS, TILE_SAND, TILE_WATER, daylight } from './world.js';
import { fxDraw, fxShakeOffset } from './fx.js';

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

/** Deterministic 0..1 hash for a tile + salt (no Math.random in layout). */
function hashRand(tx, ty, salt) {
  let h = (Math.imul(tx | 0, 374761393) + Math.imul(ty | 0, 668265263) + Math.imul(salt | 0, 974634211)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function tileBaseColor(tile, variant) {
  if (tile === TILE_WATER) return RAMP.water[1];
  if (tile === TILE_SAND) return RAMP.sand[1];
  if (tile === TILE_DIRT) return RAMP.dirt[1];
  if (tile === TILE_FOREST) return ['#446e33', '#4a7d3c', '#4f8340', '#40682f'][variant];
  return GRASS_VARIANTS[variant];
}

// Blob autotile priority: the higher tile draws the neighbour's colour as
// soft bumps over its own edge, so each boundary is drawn exactly once.
const TILE_PRIORITY = [3, 3, 2, 0, 1];

function drawTile(ctx, world, tx, ty, x, y, timeSeconds) {
  const s = WORLD.tile;
  const tile = world.tileAt(tx, ty);
  const variant = world.tileVarAt ? world.tileVarAt(tx, ty) : 0;
  const base = tileBaseColor(tile, variant);

  if (tile === TILE_WATER) {
    const g = ctx.createLinearGradient(x, y, x, y + s);
    g.addColorStop(0, RAMP.water[2]);
    g.addColorStop(1, RAMP.water[1]);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = RAMP.water[3];
    ctx.globalAlpha = 0.5;
    const wob = Math.sin(timeSeconds * 1.4 + (tx + ty) * 1.3) * 3;
    ctx.fillRect(x + 8, y + 14 + wob, 20, 2);
    ctx.fillRect(x + 24, y + 30 - wob, 16, 2);
    ctx.globalAlpha = 1;
    // Foam where water meets land.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    if (world.tileAt(tx + 1, ty) !== TILE_WATER) ctx.fillRect(x + s - 3, y + 6 + hashRand(tx, ty, 9) * 30, 3, 10);
    if (world.tileAt(tx, ty + 1) !== TILE_WATER) ctx.fillRect(x + 6 + hashRand(tx, ty, 10) * 30, y + s - 3, 10, 3);
    return;
  }

  ctx.fillStyle = base;
  ctx.fillRect(x, y, s, s);

  // NOTE: no per-tile vertical gradient here — a gradient repeated every
  // 48px tile reads as horizontal banding across the whole screen.

  // Bayer2 dither speckles + tufts/pebbles, placed by the tile hash.
  const speckDark = tile === TILE_DIRT ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.10)';
  const speckLight = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 6; i += 1) {
    const px = x + 5 + hashRand(tx, ty, i * 2 + 1) * (s - 10);
    const py = y + 5 + hashRand(tx, ty, i * 2 + 2) * (s - 10);
    ctx.fillStyle = i % 2 ? speckLight : speckDark;
    ctx.fillRect(px, py, 3, 2);
  }
  if (tile === TILE_GRASS || tile === TILE_FOREST) {
    ctx.strokeStyle = tile === TILE_FOREST ? 'rgba(0,0,0,0.18)' : 'rgba(60,110,40,0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i += 1) {
      const px = x + 7 + hashRand(tx, ty, 20 + i) * (s - 14);
      const py = y + 10 + hashRand(tx, ty, 30 + i) * (s - 16);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 2, py - 6);
      ctx.moveTo(px + 2, py);
      ctx.lineTo(px + 3, py - 5);
      ctx.stroke();
    }
    if (tile === TILE_FOREST) {
      // Leaf litter.
      ctx.fillStyle = 'rgba(20,40,16,0.25)';
      for (let i = 0; i < 4; i += 1) {
        ctx.fillRect(x + 4 + hashRand(tx, ty, 40 + i) * (s - 8), y + 4 + hashRand(tx, ty, 50 + i) * (s - 8), 3, 2);
      }
    }
  } else if (tile === TILE_DIRT) {
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    for (let i = 0; i < 3; i += 1) {
      ctx.fillRect(x + 6 + hashRand(tx, ty, 60 + i) * (s - 12), y + 6 + hashRand(tx, ty, 70 + i) * (s - 12), 4, 3);
    }
  } else if (tile === TILE_SAND) {
    ctx.fillStyle = 'rgba(120,90,40,0.25)';
    for (let i = 0; i < 3; i += 1) {
      ctx.fillRect(x + 6 + hashRand(tx, ty, 80 + i) * (s - 12), y + 6 + hashRand(tx, ty, 90 + i) * (s - 12), 2, 2);
    }
  }

  // Blob autotile: soft bumps of the lower-priority neighbour's colour
  // intruding over this tile's edge (never a full straight seam).
  const dirs = [[1, 0, 0], [-1, 0, 1], [0, 1, 2], [0, -1, 3]];
  for (const [dx, dy] of dirs) {
    const nt = world.tileAt(tx + dx, ty + dy);
    if (nt === tile || TILE_PRIORITY[nt] >= TILE_PRIORITY[tile]) continue;
    const ncol = tileBaseColor(nt, world.tileVarAt ? world.tileVarAt(tx + dx, ty + dy) : 0);
    ctx.fillStyle = ncol;
    const bumps = 2;
    for (let b = 0; b < bumps; b += 1) {
      const along = (b + 0.5) / bumps * s + (hashRand(tx, ty, 100 + dx * 7 + dy * 13 + b) - 0.5) * 10;
      const r = 11 + hashRand(tx, ty, 120 + dx * 7 + dy * 13 + b) * 7;
      if (dx === 1) circle(ctx, x + s, y + along, r, ncol);
      else if (dx === -1) circle(ctx, x, y + along, r, ncol);
      else if (dy === 1) circle(ctx, x + along, y + s, r, ncol);
      else circle(ctx, x + along, y, r, ncol);
    }
  }
}

// ---- Pre-rendered SDF sprites (zero-asset: drawn once to offscreen canvas) ----
let spriteCache = null;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function buildTreeSprite(variant) {
  const c = makeCanvas(110, 132);
  const ctx = c.getContext('2d');
  const cx = 55;
  const lean = variant === 1 ? -4 : variant === 2 ? 4 : 0;
  // Trunk: capsule with a warm lit edge and a dark outline.
  const tg = ctx.createLinearGradient(cx - 6, 0, cx + 6, 0);
  tg.addColorStop(0, RAMP.trunk[0]);
  tg.addColorStop(0.55, RAMP.trunk[1]);
  tg.addColorStop(1, RAMP.trunk[2]);
  ctx.fillStyle = tg;
  roundRectPath(ctx, cx - 6 + lean * 0.3, 82, 12, 46, 5);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Canopy: 3 stacked circles, smooth-min look, dark bottom -> lit top.
  const blobs = [
    { x: cx - 22 + lean, y: 78, r: 24 },
    { x: cx + 22 + lean, y: 78, r: 24 },
    { x: cx + lean, y: 52, r: 30 },
    { x: cx + lean, y: 30, r: 20 },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r);
    g.addColorStop(0, RAMP.pine[2]);
    g.addColorStop(0.7, RAMP.pine[1]);
    g.addColorStop(1, RAMP.pine[0]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Outline the silhouette + warm specular dots where the sun hits.
  ctx.strokeStyle = 'rgba(10,16,10,0.55)';
  ctx.lineWidth = 2;
  for (const b of blobs) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r - 1, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
  }
  ctx.fillStyle = RAMP.pine[3];
  circle(ctx, cx - 12 + lean, 34, 4, RAMP.pine[3]);
  circle(ctx, cx + 6 + lean, 48, 3, RAMP.pine[3]);
  circle(ctx, cx - 26 + lean, 66, 3, RAMP.pine[3]);
  return c;
}

function buildRockSprite(variant) {
  const c = makeCanvas(76, 54);
  const ctx = c.getContext('2d');
  const wob = variant === 1 ? 6 : -4;
  const g = ctx.createLinearGradient(14, 6, 62, 48);
  g.addColorStop(0, RAMP.rock[3]);
  g.addColorStop(0.45, RAMP.rock[2]);
  g.addColorStop(1, RAMP.rock[0]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(10, 46);
  ctx.quadraticCurveTo(8, 22, 26 + wob, 12);
  ctx.quadraticCurveTo(44, 4, 58, 14);
  ctx.quadraticCurveTo(70, 24, 66, 46);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facet + specular.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(30 + wob, 14);
  ctx.lineTo(38, 34);
  ctx.lineTo(52, 44);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(28 + wob, 16, 9, 4, -0.4, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function buildBushSprite() {
  const c = makeCanvas(80, 62);
  const ctx = c.getContext('2d');
  const blobs = [
    { x: 20, y: 40, r: 17 },
    { x: 40, y: 32, r: 20 },
    { x: 60, y: 40, r: 17 },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x - 5, b.y - 6, 2, b.x, b.y, b.r);
    g.addColorStop(0, RAMP.berryBush[2]);
    g.addColorStop(0.7, RAMP.berryBush[1]);
    g.addColorStop(1, RAMP.berryBush[0]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(10,16,10,0.5)';
  ctx.lineWidth = 1.5;
  for (const b of blobs) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r - 1, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  ctx.fillStyle = RAMP.berryBush[3];
  circle(ctx, 30, 24, 3, RAMP.berryBush[3]);
  circle(ctx, 50, 22, 3, RAMP.berryBush[3]);
  return c;
}

function buildBearSprite() {
  // Big, hunched, dark brown: a body with a shoulder hump, a broad head
  // with a grey muzzle, small round ears, heavy paws. ~120x96.
  const c = makeCanvas(120, 96);
  const ctx = c.getContext('2d');
  const cx = 60;
  // Legs + paws (behind the body).
  ctx.fillStyle = RAMP.bear[0];
  for (const lx of [cx - 26, cx - 8, cx + 10, cx + 28]) {
    roundRectPath(ctx, lx - 7, 62, 14, 26, 6);
    ctx.fill();
  }
  ctx.fillStyle = RAMP.bear[3];
  for (const lx of [cx - 26, cx - 8, cx + 10, cx + 28]) {
    ctx.beginPath();
    ctx.ellipse(lx, 88, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body: hunched ellipse, ramp-shaded dark bottom -> lit hump.
  const bg = ctx.createLinearGradient(cx, 12, cx, 78);
  bg.addColorStop(0, RAMP.bear[2]);
  bg.addColorStop(0.55, RAMP.bear[1]);
  bg.addColorStop(1, RAMP.bear[0]);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(cx, 52, 40, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Shoulder hump.
  const hg = ctx.createRadialGradient(cx - 6, 22, 4, cx, 28, 24);
  hg.addColorStop(0, RAMP.bear[2]);
  hg.addColorStop(1, RAMP.bear[1]);
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.ellipse(cx - 4, 28, 22, 15, -0.2, 0, Math.PI * 2);
  ctx.fill();
  // Head: broad, with a grey muzzle and a dark nose.
  const headG = ctx.createRadialGradient(cx + 32, 26, 3, cx + 36, 32, 18);
  headG.addColorStop(0, RAMP.bear[2]);
  headG.addColorStop(1, RAMP.bear[1]);
  ctx.fillStyle = headG;
  ctx.beginPath();
  ctx.arc(cx + 36, 32, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Ears.
  ctx.fillStyle = RAMP.bear[1];
  circle(ctx, cx + 24, 18, 6, RAMP.bear[1]);
  circle(ctx, cx + 46, 16, 6, RAMP.bear[1]);
  ctx.fillStyle = RAMP.bear[3];
  circle(ctx, cx + 24, 18, 2.5, RAMP.bear[3]);
  circle(ctx, cx + 46, 16, 2.5, RAMP.bear[3]);
  // Muzzle + nose + eye.
  ctx.fillStyle = '#8d8578';
  ctx.beginPath();
  ctx.ellipse(cx + 46, 38, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  circle(ctx, cx + 53, 34, 3.5, '#14101f');
  circle(ctx, cx + 36, 28, 2.4, '#14101f');
  // Back bristle strokes.
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(cx - 30 + i * 12, 30 + (i % 2) * 6);
    ctx.lineTo(cx - 26 + i * 12, 22 + (i % 2) * 6);
    ctx.stroke();
  }
  return c;
}

function buildBoarSprite() {
  // Low, long, bristly: dark hide, a bristle ridge, a long snout with
  // white tusks, small legs, a thin tail. ~84x56.
  const c = makeCanvas(84, 56);
  const ctx = c.getContext('2d');
  const cx = 42;
  // Legs.
  ctx.strokeStyle = RAMP.boar[0];
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const lx of [cx - 20, cx - 6, cx + 8, cx + 22]) {
    ctx.beginPath();
    ctx.moveTo(lx, 34);
    ctx.lineTo(lx, 48);
    ctx.stroke();
  }
  // Tail.
  ctx.strokeStyle = RAMP.boar[0];
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 32, 30);
  ctx.quadraticCurveTo(cx - 40, 26, cx - 38, 18);
  ctx.stroke();
  // Body: long low ellipse, ramp-shaded.
  const bg = ctx.createLinearGradient(cx, 12, cx, 44);
  bg.addColorStop(0, RAMP.boar[2]);
  bg.addColorStop(0.6, RAMP.boar[1]);
  bg.addColorStop(1, RAMP.boar[0]);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(cx, 30, 32, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Bristle ridge along the back.
  ctx.strokeStyle = RAMP.boar[0];
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i += 1) {
    const bx = cx - 22 + i * 9;
    ctx.beginPath();
    ctx.moveTo(bx, 18 - (i % 2));
    ctx.lineTo(bx + 2, 10 - (i % 2));
    ctx.stroke();
  }
  // Head + long snout.
  const headG = ctx.createRadialGradient(cx + 28, 24, 2, cx + 30, 28, 12);
  headG.addColorStop(0, RAMP.boar[2]);
  headG.addColorStop(1, RAMP.boar[1]);
  ctx.fillStyle = headG;
  ctx.beginPath();
  ctx.arc(cx + 30, 28, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Snout + nose.
  ctx.fillStyle = RAMP.boar[2];
  ctx.beginPath();
  ctx.moveTo(cx + 38, 26);
  ctx.lineTo(cx + 48, 30);
  ctx.lineTo(cx + 38, 34);
  ctx.closePath();
  ctx.fill();
  circle(ctx, cx + 47, 30, 2.2, '#14101f');
  // Ear + eye.
  ctx.fillStyle = RAMP.boar[0];
  ctx.beginPath();
  ctx.moveTo(cx + 24, 20);
  ctx.lineTo(cx + 28, 12);
  ctx.lineTo(cx + 32, 20);
  ctx.closePath();
  ctx.fill();
  circle(ctx, cx + 32, 25, 2, '#14101f');
  // Tusks: two white upward curves.
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx + 40, 36);
  ctx.quadraticCurveTo(cx + 44, 30, cx + 42, 26);
  ctx.stroke();
  return c;
}

function sprites() {
  if (!spriteCache) {
    spriteCache = {
      trees: [buildTreeSprite(0), buildTreeSprite(1), buildTreeSprite(2)],
      rocks: [buildRockSprite(0), buildRockSprite(1)],
      bush: buildBushSprite(),
      bear: buildBearSprite(),
      boar: buildBoarSprite(),
    };
  }
  return spriteCache;
}

function drawTree(ctx, node, timeSeconds) {
  const sway = Math.sin(timeSeconds * 1.2 + node.sway) * 2.5;
  const spr = sprites().trees[node.id % 3];
  ctx.save();
  if (node.amount < node.maxAmount) ctx.globalAlpha = 0.85;
  ctx.drawImage(spr, node.x - 55 + sway, node.y - 128);
  ctx.restore();
  if (node.amount < node.maxAmount) {
    // Half-felled: a pale chop mark across the trunk.
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(node.x - 14 + sway, node.y - 26);
    ctx.lineTo(node.x + 10 + sway, node.y - 34);
    ctx.stroke();
  }
}

function drawRock(ctx, node) {
  const spr = sprites().rocks[node.id % 2];
  ctx.drawImage(spr, node.x - 38, node.y - 48);
}

function drawBush(ctx, node, timeSeconds) {
  ctx.drawImage(sprites().bush, node.x - 40, node.y - 56);
  if (node.amount > 0) {
    const bob = Math.sin(timeSeconds * 2 + node.sway) * 1.5;
    for (let i = 0; i < node.amount; i += 1) {
      const bx = node.x - 12 + i * 8;
      const by = node.y - 18 + bob + (i % 2) * 8;
      circle(ctx, bx, by, 4.5, RAMP.berry[1]);
      circle(ctx, bx - 1.5, by - 1.5, 1.6, RAMP.berry[3]);
    }
  }
}

function drawCampfire(ctx, s, timeSeconds) {
  // Warm glow pool behind the fire.
  const glow = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, 62);
  glow.addColorStop(0, 'rgba(255,150,50,0.30)');
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a5a60';
  ctx.beginPath();
  ctx.arc(s.x, s.y + 6, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#77777e';
  ctx.beginPath();
  ctx.arc(s.x - 6, s.y + 4, 8, 0, Math.PI * 2);
  ctx.arc(s.x + 7, s.y + 5, 7, 0, Math.PI * 2);
  ctx.fill();
  // Crossed logs with shading.
  ctx.strokeStyle = RAMP.trunk[1];
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 8);
  ctx.lineTo(s.x + 12, s.y - 2);
  ctx.moveTo(s.x + 12, s.y + 8);
  ctx.lineTo(s.x - 12, s.y - 2);
  ctx.stroke();
  ctx.strokeStyle = RAMP.trunk[3];
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 6);
  ctx.lineTo(s.x + 12, s.y - 4);
  ctx.stroke();
  if (s.lit) {
    // Flicker from layered sines (smooth noise, no random buzz).
    const flick = Math.sin(timeSeconds * 9 + s.x) * 2 + Math.sin(timeSeconds * 13.7) * 1.5 + Math.sin(timeSeconds * 5.3 + s.y) * 1.2;
    const flame = (w, h, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(s.x - w, s.y + 2);
      ctx.quadraticCurveTo(s.x - w * 0.7, s.y - h * 0.85 - flick, s.x, s.y - h - flick);
      ctx.quadraticCurveTo(s.x + w * 0.7, s.y - h * 0.85 - flick, s.x + w, s.y + 2);
      ctx.closePath();
      ctx.fill();
    };
    flame(11, 30, COLORS.fireEdge);
    flame(7, 21, COLORS.fireMid);
    flame(4, 12, COLORS.fireCore);
  }
}

function drawWall(ctx, s) {
  ctx.fillStyle = RAMP.trunk[0];
  roundRectPath(ctx, s.x - 23, s.y - 19, 46, 36, 3);
  ctx.fill();
  for (let i = 0; i < 4; i += 1) {
    const g = ctx.createLinearGradient(s.x - 20 + i * 11, 0, s.x - 13 + i * 11, 0);
    g.addColorStop(0, '#a4713a');
    g.addColorStop(1, '#8a5f33');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - 20 + i * 11, s.y - 16, 7, 30);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(s.x - 14 + i * 11, s.y - 12, 1.5, 22);
  }
  ctx.fillStyle = RAMP.trunk[2];
  ctx.fillRect(s.x - 22, s.y - 20, 44, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(s.x - 22, s.y - 20, 44, 2);
}

function drawShelter(ctx, s) {
  ctx.fillStyle = RAMP.dirt[1];
  roundRectPath(ctx, s.x - 34, s.y - 6, 68, 22, 3);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Roof: layered pine with shingle strokes (not a flat triangle).
  const rg = ctx.createLinearGradient(s.x - 40, s.y - 42, s.x + 40, s.y - 4);
  rg.addColorStop(0, RAMP.pine[2]);
  rg.addColorStop(0.6, RAMP.pine[1]);
  rg.addColorStop(1, RAMP.pine[0]);
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(s.x - 40, s.y - 4);
  ctx.lineTo(s.x, s.y - 42);
  ctx.lineTo(s.x + 40, s.y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i += 1) {
    const yy = s.y - 4 - i * 10;
    const half = 40 - i * 10;
    ctx.beginPath();
    ctx.moveTo(s.x - half, yy);
    ctx.lineTo(s.x + half, yy);
    ctx.stroke();
  }
  ctx.fillStyle = '#2b1d12';
  roundRectPath(ctx, s.x - 10, s.y - 6, 20, 16, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,190,80,0.5)';
  ctx.fillRect(s.x - 7, s.y - 3, 14, 3);
}

function drawPlayer(ctx, player, timeSeconds) {
  const x = player.x;
  const y = player.y;
  const walkPhase = player.moving ? Math.sin(timeSeconds * 11) : Math.sin(timeSeconds * 2) * 0.35;
  const bob = player.moving ? Math.abs(Math.sin(timeSeconds * 11)) * -2 : Math.sin(timeSeconds * 2) * 1;
  const blink = player.hurtTimer > 0 && Math.floor(timeSeconds * 14) % 2 === 0;
  // Squash & stretch (pose): stretch on the stride, squash on landing.
  const squashX = 1 - walkPhase * 0.045;
  const squashY = 1 + walkPhase * 0.05;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y + 16);
  ctx.scale(squashX, squashY);
  ctx.translate(-x, -(y + 16));
  // Legs + boots, alternating stride.
  const legSwing = player.moving ? Math.sin(timeSeconds * 11) * 5 : 0;
  ctx.fillStyle = '#33363f';
  roundRectPath(ctx, x - 10, y + 3 + legSwing * 0.3, 8, 12, 3);
  ctx.fill();
  roundRectPath(ctx, x + 2, y + 3 - legSwing * 0.3, 8, 12, 3);
  ctx.fill();
  ctx.fillStyle = '#1f2126';
  ctx.fillRect(x - 10, y + 12 + legSwing * 0.3, 8, 3);
  ctx.fillRect(x + 2, y + 12 - legSwing * 0.3, 8, 3);
  // Coat: rounded, ramp-shaded, dark outline, belt + collar.
  const cg = ctx.createLinearGradient(x - 12, y - 12 + bob, x + 12, y + 8 + bob);
  cg.addColorStop(0, RAMP.coat[2]);
  cg.addColorStop(0.55, RAMP.coat[1]);
  cg.addColorStop(1, RAMP.coat[0]);
  ctx.fillStyle = cg;
  roundRectPath(ctx, x - 12, y - 12 + bob, 24, 19, 7);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = RAMP.coat[0];
  ctx.fillRect(x - 12, y + 1 + bob, 24, 4);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(x - 2, y + 1 + bob, 4, 4);
  ctx.fillStyle = RAMP.coat[3];
  ctx.fillRect(x - 9, y - 9 + bob, 5, 3);
  // Head + eyes facing the walk direction + hat.
  const hg = ctx.createRadialGradient(x - 3, y - 24 + bob, 2, x, y - 20 + bob, 11);
  hg.addColorStop(0, RAMP.skin[2]);
  hg.addColorStop(1, RAMP.skin[1]);
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(x, y - 20 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#1d1a24';
  circle(ctx, x + player.facing * 3 - 3.5, y - 21 + bob, 1.6, '#1d1a24');
  circle(ctx, x + player.facing * 3 + 3.5, y - 21 + bob, 1.6, '#1d1a24');
  // Hat: wide brim + dome + band.
  ctx.fillStyle = '#5d3a1a';
  ctx.beginPath();
  ctx.ellipse(x, y - 29 + bob, 12, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRectPath(ctx, x - 7, y - 39 + bob, 14, 10, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(x - 7, y - 31 + bob, 14, 2.5);
  // Weapon in hand: golok (wide curved blade) > spear > axe — swings with
  // attackTimer. A crafted bow rides on the back.
  if (player.hasBow) {
    ctx.strokeStyle = '#8a5f33';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x - player.facing * 4, y - 2 + bob, 13, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - player.facing * 4 - 12, y - 2 + bob - 4);
    ctx.lineTo(x - player.facing * 4 + 12, y - 2 + bob - 4);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(x + player.facing * 14, y - 6 + bob);
  ctx.rotate(player.facing * 0.5 + (player.attackTimer > 0 ? -1.1 * player.facing : 0));
  const wg = ctx.createLinearGradient(0, 12, 0, -20);
  wg.addColorStop(0, RAMP.trunk[1]);
  wg.addColorStop(1, RAMP.trunk[2]);
  ctx.strokeStyle = wg;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(0, -20);
  ctx.stroke();
  if (player.hasGolok) {
    // Golok: a wide, slightly curved blade.
    ctx.fillStyle = '#d8d8de';
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.quadraticCurveTo(7, -24, 5, -14);
    ctx.lineTo(-3, -14);
    ctx.quadraticCurveTo(-5, -22, 0, -30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.quadraticCurveTo(4, -24, 3, -15);
    ctx.lineTo(0, -15);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#d8d8de';
    ctx.beginPath();
    ctx.moveTo(0, -29);
    ctx.lineTo(-4.5, -18);
    ctx.lineTo(4.5, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(0, -29);
    ctx.lineTo(-2, -19);
    ctx.lineTo(0, -19);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function drawWolf(ctx, wolf, timeSeconds) {
  const x = wolf.x;
  const y = wolf.y;
  const run = Math.sin(timeSeconds * 12 + wolf.phase) * 3;
  const blink = wolf.hurtTimer > 0 && Math.floor(timeSeconds * 16) % 2 === 0;
  const dir = wolf.faceLeft ? -1 : 1;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.5;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail (behind the body).
  ctx.strokeStyle = RAMP.wolf[0];
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - dir * 18, y);
  ctx.quadraticCurveTo(x - dir * 30, y - 8 + run * 0.4, x - dir * 33, y + 4);
  ctx.stroke();
  // Legs, alternating pairs.
  ctx.strokeStyle = RAMP.wolf[0];
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 6);
  ctx.lineTo(x - 12 + run, y + 13);
  ctx.moveTo(x + 12, y + 6);
  ctx.lineTo(x + 12 - run, y + 13);
  ctx.moveTo(x - 5, y + 7);
  ctx.lineTo(x - 5 - run * 0.7, y + 13);
  ctx.moveTo(x + 5, y + 7);
  ctx.lineTo(x + 5 + run * 0.7, y + 13);
  ctx.stroke();
  // Body: low prowling ellipse, ramp-shaded, dark ridge on the back.
  const bg = ctx.createLinearGradient(x, y - 8, x, y + 12);
  bg.addColorStop(0, RAMP.wolf[2]);
  bg.addColorStop(0.6, RAMP.wolf[1]);
  bg.addColorStop(1, RAMP.wolf[0]);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(x, y + 2 + run * 0.3, 21, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = RAMP.wolf[0];
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 5);
  ctx.quadraticCurveTo(x, y - 9, x + 16, y - 5);
  ctx.stroke();
  // Head + ears + snout, facing the player.
  const hg = ctx.createRadialGradient(x + dir * 18 - 3, y - 8, 2, x + dir * 18, y - 4, 11);
  hg.addColorStop(0, RAMP.wolf[2]);
  hg.addColorStop(1, RAMP.wolf[1]);
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(x + dir * 18, y - 4 + run * 0.3, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = RAMP.wolf[0];
  ctx.beginPath();
  ctx.moveTo(x + dir * 12, y - 11);
  ctx.lineTo(x + dir * 16, y - 21);
  ctx.lineTo(x + dir * 21, y - 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c98a8a';
  ctx.beginPath();
  ctx.moveTo(x + dir * 14.5, y - 12);
  ctx.lineTo(x + dir * 16, y - 17);
  ctx.lineTo(x + dir * 18.5, y - 12);
  ctx.closePath();
  ctx.fill();
  // Snout + nose.
  ctx.fillStyle = RAMP.wolf[2];
  ctx.beginPath();
  ctx.moveTo(x + dir * 24, y - 7);
  ctx.lineTo(x + dir * 35, y - 2);
  ctx.lineTo(x + dir * 24, y + 1);
  ctx.closePath();
  ctx.fill();
  circle(ctx, x + dir * 34, y - 2 + run * 0.3, 2.4, '#14101f');
  // Glowing eyes.
  ctx.save();
  ctx.shadowColor = COLORS.wolfEye;
  ctx.shadowBlur = 7;
  circle(ctx, x + dir * 20, y - 7 + run * 0.3, 2.4, COLORS.wolfEye);
  ctx.restore();
  ctx.restore();
}

/** The Duskwood bear: huge, hunched, slow. A red "!" flashes above it the
 * moment it notices the player. */
function drawBear(ctx, bear, timeSeconds) {
  const x = bear.x;
  const y = bear.y;
  const dir = bear.faceLeft ? -1 : 1;
  const blink = bear.hurtTimer > 0 && Math.floor(timeSeconds * 16) % 2 === 0;
  const lumber = Math.sin(timeSeconds * 5 + bear.phase) * 2;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.5;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y + lumber * 0.3);
  ctx.scale(dir, 1);
  ctx.drawImage(sprites().bear, -60, -78);
  ctx.restore();
  if (bear.aggroFlash > 0) {
    const bob = Math.sin(timeSeconds * 10) * 3;
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 84 + bob);
  }
  ctx.restore();
}

/** The wild boar: low and bristly. While it paws the ground (telegraph) a
 * red "!" and a dashed charge line show exactly where it is about to run. */
function drawBoar(ctx, boar, timeSeconds) {
  const x = boar.x;
  const y = boar.y;
  const dir = boar.faceLeft ? -1 : 1;
  const blink = boar.hurtTimer > 0 && Math.floor(timeSeconds * 16) % 2 === 0;
  const telegraph = boar.state === 'telegraph';
  const pawing = telegraph ? Math.sin(timeSeconds * 22) * 2.5 : Math.sin(timeSeconds * 9 + boar.phase) * 1.5;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.5;
  if (telegraph) {
    // Pulsing danger ring + the charge line, so the dodge is readable.
    const pulse = 0.5 + Math.sin(timeSeconds * 12) * 0.3;
    ctx.strokeStyle = 'rgba(255,70,60,' + pulse.toFixed(2) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 30, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    const tx = x + (boar.chargeX || (boar.faceLeft ? -1 : 1)) * 190;
    const ty = y + (boar.chargeY || 0) * 190;
    ctx.save();
    ctx.setLineDash([9, 8]);
    ctx.strokeStyle = 'rgba(255,70,60,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 52 + Math.sin(timeSeconds * 10) * 3);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 26, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y + pawing * 0.3);
  ctx.scale(dir, 1);
  ctx.drawImage(sprites().boar, -42, -44);
  ctx.restore();
  ctx.restore();
}

/** One arrow in flight: a thin shaft along its velocity. */
function drawArrow(ctx, a) {
  const len = 20;
  const d = Math.hypot(a.vx, a.vy) || 1;
  const ux = a.vx / d;
  const uy = a.vy / d;
  ctx.strokeStyle = '#d8c49a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x - ux * len, a.y - uy * len);
  ctx.lineTo(a.x, a.y);
  ctx.stroke();
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.moveTo(a.x + ux * 6, a.y + uy * 6);
  ctx.lineTo(a.x - ux * 3 + -uy * 3, a.y - uy * 3 + ux * 3);
  ctx.lineTo(a.x - ux * 3 + uy * 3, a.y - uy * 3 - ux * 3);
  ctx.closePath();
  ctx.fill();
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
  if (light >= 0.98) {
    drawVignette(ctx, 0.10);
    return;
  }
  const darkness = 1 - light;
  const layer = nightLayer();
  const lctx = layer.getContext('2d');
  lctx.clearRect(0, 0, VIEW.width, VIEW.height);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = 'rgba(8,10,32,' + (darkness * 0.76).toFixed(3) + ')';
  lctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Cut warm light holes around the player, the torch and every campfire.
  // Smooth 4-stop radial falloff + flicker from layered sines (noise).
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, radius, flickAmt) => {
    const sx = wx - camera.x;
    const sy = wy - camera.y;
    const flick = flickAmt * (Math.sin(timeSeconds * 7.3 + wx * 0.05) * 0.5 + Math.sin(timeSeconds * 11.7 + wy * 0.03) * 0.35 + Math.sin(timeSeconds * 4.1) * 0.15);
    const r = radius + flick;
    const g = lctx.createRadialGradient(sx, sy, 6, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,0.98)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.88)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, r, 0, Math.PI * 2);
    lctx.fill();
  };
  hole(player.x, player.y, player.hasTorch ? 210 : 135, 6);
  for (const s of world.structures) {
    if (s.kind === 'campfire' && s.lit) hole(s.x, s.y, 240, 14);
  }
  ctx.drawImage(layer, 0, 0);
  // Warm light pools over the lit areas (coloured, layered falloff).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pool = (wx, wy, radius, alpha) => {
    const sx = wx - camera.x;
    const sy = wy - camera.y;
    const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, radius);
    g.addColorStop(0, 'rgba(255,170,70,' + alpha.toFixed(3) + ')');
    g.addColorStop(0.5, 'rgba(255,130,40,' + (alpha * 0.45).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,130,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const s of world.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    pool(s.x, s.y, 230, 0.24);
  }
  if (player.hasTorch) pool(player.x, player.y, 170, 0.14);
  ctx.restore();
  drawVignette(ctx, 0.30);
}

/** Soft darkened corners; stronger at night, faint by day. */
function drawVignette(ctx, strength) {
  const g = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, Math.min(VIEW.width, VIEW.height) * 0.42,
    VIEW.width / 2, VIEW.height / 2, Math.max(VIEW.width, VIEW.height) * 0.75,
  );
  g.addColorStop(0, 'rgba(6,8,20,0)');
  g.addColorStop(1, 'rgba(6,8,20,' + strength.toFixed(2) + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

/**
 * Draw the whole world for one frame. `game` carries world, player, pack,
 * toasts, gather progress and the running clock.
 */
export function drawWorld(ctx, game) {
  const { world, player, pack, toasts, timeSeconds } = game;
  const baseCamera = cameraFor(player);
  // Trauma shake only ever moves the camera, never a body (game-feel).
  const shake = fxShakeOffset(game.fx);
  const camera = { x: baseCamera.x + Math.round(shake.x), y: baseCamera.y + Math.round(shake.y) };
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
      drawTile(ctx, world, tx, ty, tx * tile - camera.x, ty * tile - camera.y, timeSeconds);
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
  for (const b of pack.bears) {
    if (inView(b.x, b.y)) {
      b.faceLeft = b.x > player.x;
      drawables.push({ y: b.y, draw: () => drawBear(ctx, b, timeSeconds) });
    }
  }
  for (const b of pack.boars) {
    if (inView(b.x, b.y)) {
      b.faceLeft = b.x > player.x;
      drawables.push({ y: b.y, draw: () => drawBoar(ctx, b, timeSeconds) });
    }
  }
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, timeSeconds) });
  // Entities live in world coordinates: translate once so every tree, wolf
  // and the player land where the camera says they are.
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  for (const a of pack.arrows) drawArrow(ctx, a);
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
    ctx.save();
    ctx.shadowColor = '#ffd23e';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, sy, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(sx, sy, 13, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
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

  // Night darkness + firelight, then FX sparks, rain and fog on top.
  drawNightOverlay(ctx, world, player, camera, timeSeconds);
  fxDraw(ctx, game.fx, camera);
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
