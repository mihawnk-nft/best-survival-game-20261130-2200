// Emberwild — the HUD and the screens: health/hunger/warmth bars, the clock,
// the inventory strip, the minimap, and the title / craft / pause / game-over
// panels. All of it drawn in the same chunky pixel style as the world.
import { VIEW, WORLD } from './config.js';
import { INVENTORY_SLOTS, ITEM_COLORS, ITEM_NAMES } from './items.js';
import { clockText, isNight } from './world.js';
import { RECIPES, canAfford, costText } from './crafting.js';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(12,14,22,' + (alpha === undefined ? 0.72 : alpha) + ')';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

function bar(ctx, x, y, w, h, fraction, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, fraction))), h - 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h / 2 + 4);
}

function drawMinimap(ctx, world, player, pack) {
  const mw = 150;
  const mh = 150;
  const mx = VIEW.width - mw - 14;
  const my = 14;
  panel(ctx, mx, my, mw, mh, 0.6);
  const sx = mw / (world.tilesX * WORLD.tile);
  const sy = mh / (world.tilesY * WORLD.tile);
  for (let ty = 0; ty < world.tilesY; ty += 1) {
    for (let tx = 0; tx < world.tilesX; tx += 1) {
      const t = world.tileAt(tx, ty);
      ctx.fillStyle = t === 3 ? '#3f7fb5' : t === 4 ? '#c9b078' : t === 1 ? '#2e6b34' : '#6da34a';
      ctx.fillRect(mx + tx * WORLD.tile * sx, my + ty * WORLD.tile * sy, WORLD.tile * sx + 1, WORLD.tile * sy + 1);
    }
  }
  for (const s of world.structures) {
    ctx.fillStyle = s.kind === 'campfire' ? '#ff8c2e' : '#d8c49a';
    ctx.fillRect(mx + s.x * sx - 2, my + s.y * sy - 2, 4, 4);
  }
  for (const w of pack.wolves) {
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(mx + w.x * sx, my + w.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of pack.bears) {
    ctx.fillStyle = '#ff8c2e';
    ctx.beginPath();
    ctx.arc(mx + b.x * sx, my + b.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of pack.boars) {
    ctx.fillStyle = '#ff7ab8';
    ctx.beginPath();
    ctx.arc(mx + b.x * sx, my + b.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + player.x * sx, my + player.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mx + player.x * sx, my + player.y * sy, 6, 0, Math.PI * 2);
  ctx.stroke();
}

/** The always-on HUD: vitals, clock, inventory, hints and the night warning. */
export function drawHUD(ctx, game) {
  const { world, player, pack } = game;
  panel(ctx, 14, 14, 300, 96, 0.66);
  bar(ctx, 26, 26, 276, 20, player.health / 100, '#d8443c', '❤ ' + Math.ceil(player.health));
  bar(ctx, 26, 52, 276, 20, player.hunger / 100, '#e8963c', '🍖 ' + Math.ceil(player.hunger));
  bar(ctx, 26, 78, 276, 20, player.warmth / 100, '#4da3d8', '🔥 ' + Math.ceil(player.warmth));

  // Clock + day + weather.
  panel(ctx, 14, 118, 300, 34, 0.66);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  const weatherIcon = world.weather === 'rain' ? '🌧 Hujan' : world.weather === 'fog' ? '🌫 Kabut' : isNight(world) ? '🌙 Malam' : '☀️ Siang';
  ctx.fillText(clockText(world) + '  ' + weatherIcon, 26, 141);

  // Inventory strip along the bottom.
  const slot = 62;
  const gap = 8;
  const totalW = INVENTORY_SLOTS.length * slot + (INVENTORY_SLOTS.length - 1) * gap;
  const startX = (VIEW.width - totalW) / 2;
  const y = VIEW.height - 78;
  ctx.textAlign = 'center';
  for (let i = 0; i < INVENTORY_SLOTS.length; i += 1) {
    const key = INVENTORY_SLOTS[i];
    const x = startX + i * (slot + gap);
    panel(ctx, x, y, slot, slot, 0.72);
    ctx.fillStyle = ITEM_COLORS[key];
    ctx.beginPath();
    ctx.arc(x + slot / 2, y + 24, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(String(player.inventory[key] || 0), x + slot / 2, y + 50);
    ctx.font = '11px monospace';
    ctx.fillStyle = '#cfd3dc';
    ctx.fillText(ITEM_NAMES[key], x + slot / 2, y + 74 - 14);
  }
  // Gear line: spear / torch / bow / golok + arrow count.
  ctx.font = '12px monospace';
  ctx.fillStyle = '#ffd23e';
  const gear = [];
  if (player.hasSpear) gear.push('🗡 Tombak');
  if (player.hasGolok) gear.push('🔪 Golok');
  if (player.hasBow) gear.push('🏹 Busur ×' + (player.inventory.arrow || 0));
  if (player.hasTorch) gear.push('🔦 Obor');
  if (gear.length > 0) ctx.fillText(gear.join('   '), VIEW.width / 2, y - 8);

  // Context hint: gather prompt, danger banners, or the control line.
  // Danger first: a charging boar outranks everything, then a near bear.
  const chargingBoar = pack.boars.find((b) => b.state === 'telegraph' || b.state === 'charge');
  const nearBear = pack.bears.find((b) => Math.hypot(b.x - player.x, b.y - player.y) < 340);
  const nearBoar = pack.boars.find((b) => Math.hypot(b.x - player.x, b.y - player.y) < 300);
  if (chargingBoar) {
    panel(ctx, VIEW.width / 2 - 190, VIEW.height - 158, 380, 30, 0.8);
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('⚠ BABI HUTAN MENYERANG! MENGHINDAR!', VIEW.width / 2, VIEW.height - 138);
  } else if (nearBear) {
    panel(ctx, VIEW.width / 2 - 190, VIEW.height - 158, 380, 30, 0.8);
    ctx.fillStyle = '#ff8c2e';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('⚠ Beruang Duskwood mendekat! Jangan dekati!', VIEW.width / 2, VIEW.height - 138);
  } else if (nearBoar) {
    panel(ctx, VIEW.width / 2 - 170, VIEW.height - 158, 340, 30, 0.66);
    ctx.fillStyle = '#ff9ecf';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('⚠ Babi hutan di dekatmu — awas serangannya!', VIEW.width / 2, VIEW.height - 138);
  } else if (player.gatherTarget) {
    const label = player.gatherTarget.kind === 'tree' ? 'pohon' : player.gatherTarget.kind === 'rock' ? 'batu' : 'semak beri';
    panel(ctx, VIEW.width / 2 - 150, VIEW.height - 158, 300, 30, 0.66);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('Tahan [E] — kumpulkan ' + label, VIEW.width / 2, VIEW.height - 138);
  } else if (pack.wolves.length > 0) {
    panel(ctx, VIEW.width / 2 - 170, VIEW.height - 158, 340, 30, 0.66);
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('⚠ Gloomfang mendekat! [F] serang, lari ke api!', VIEW.width / 2, VIEW.height - 138);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '12px monospace';
    ctx.fillText(
      game.touchMode
        ? 'Joystick kiri gerak · tombol kanan: kumpul / serang / tembak / craft / makan'
        : 'WASD gerak · E kumpul · F serang · G tembak · C craft · Q makan · P jeda',
      VIEW.width / 2,
      VIEW.height - 132,
    );
  }

  // Night warning banner.
  if (isNight(world) && pack.wolves.length === 0) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('🌙 Malam tiba — Gloomfang berburu. Tetap dekat api!', VIEW.width / 2, 176);
  }

  drawMinimap(ctx, world, player, pack);
}

/** Title screen: the game's name, the promise, and the controls. */
export function drawTitle(ctx, game) {
  const { world, timeSeconds } = game;
  ctx.fillStyle = 'rgba(10,12,24,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const bob = Math.sin(timeSeconds * 1.6) * 4;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('EMBERWILD', VIEW.width / 2, 210 + bob);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('Bertahanlah di Rimba Senja — kumpulkan, bangun, lawan malam.', VIEW.width / 2, 252 + bob);
  ctx.font = '15px monospace';
  ctx.fillStyle = '#cfd3dc';
  ctx.fillText('Siang untuk mengumpulkan. Malam untuk bertahan. Api adalah temanmu.', VIEW.width / 2, 284 + bob);
  panel(ctx, VIEW.width / 2 - 260, 330, 520, 150, 0.7);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px monospace';
  const lines = [
    'WASD / Panah — bergerak      E — kumpulkan kayu, batu, beri',
    'F — serang (golok / tombak)  G — tembak panah (butuh busur)',
    'Q — makan beri / daging      C — menu craft (api, dinding, rumah)',
    'P — jeda        M — bisu        Beruang & babi hutan berkeliaran!',
    'Di HP: joystick kiri + tombol aksi di layar.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 362 + i * 26));
  const pulse = 0.6 + Math.sin(timeSeconds * 4) * 0.4;
  ctx.fillStyle = 'rgba(255,210,62,' + pulse.toFixed(2) + ')';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('Tekan ENTER untuk bermain', VIEW.width / 2, 540);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '13px monospace';
  ctx.fillText('Game orisinal — dibuat untuk make.fun "Make the best survival game"', VIEW.width / 2, 580);
  void world;
}

/** Craft menu panel; returns the clickable recipe button rects for the mouse. */
export function drawCraftMenu(ctx, game) {
  const { player } = game;
  const w = 560;
  const h = 130 + RECIPES.length * 64;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h, 0.88);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('⚒  CRAFT — Bangun & Buat', VIEW.width / 2, y + 38);
  ctx.fillStyle = '#cfd3dc';
  ctx.font = '13px monospace';
  ctx.fillText('Klik resep, atau tekan 1-8. [C] / [Esc] menutup.', VIEW.width / 2, y + 62);
  const rects = [];
  RECIPES.forEach((recipe, i) => {
    const ry = y + 78 + i * 64;
    const affordable = canAfford(player, recipe);
    const owned = (recipe.id === 'spear' && player.hasSpear) || (recipe.id === 'torch' && player.hasTorch)
      || (recipe.id === 'bow' && player.hasBow) || (recipe.id === 'golok' && player.hasGolok);
    ctx.fillStyle = affordable && !owned ? 'rgba(255,210,62,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x + 16, ry, w - 32, 54);
    ctx.strokeStyle = affordable && !owned ? '#ffd23e' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 16, ry, w - 32, 54);
    ctx.fillStyle = affordable && !owned ? '#ffffff' : '#9aa0ad';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'left';
    ctx.fillText((i + 1) + '. ' + recipe.name, x + 30, ry + 22);
    ctx.font = '12px monospace';
    ctx.fillStyle = '#cfd3dc';
    ctx.fillText(recipe.desc, x + 30, ry + 42);
    ctx.textAlign = 'right';
    ctx.fillStyle = affordable ? '#8fe388' : '#ff8a7a';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(owned ? 'DIMILIKI ✓' : costText(recipe), x + w - 30, ry + 22);
    ctx.textAlign = 'center';
    rects.push({ x: x + 16, y: ry, w: w - 32, h: 54, recipeId: recipe.id });
  });
  return rects;
}

/** Pause overlay. */
export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8,10,20,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('⏸  JEDA', VIEW.width / 2, 320);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#cfd3dc';
  ctx.fillText('Tekan P atau Enter untuk lanjut bermain.', VIEW.width / 2, 360);
}

/** Game-over screen with the run's stats. */
export function drawGameOver(ctx, game) {
  const { player } = game;
  ctx.fillStyle = 'rgba(12,6,10,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b5e';
  ctx.font = 'bold 52px monospace';
  ctx.fillText('KAMU TIDAK BERTAHAN', VIEW.width / 2, 260);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px monospace';
  ctx.fillText('Rimba Senja menelanmu di hari ke-' + player.day + '.', VIEW.width / 2, 300);
  panel(ctx, VIEW.width / 2 - 220, 330, 440, 130, 0.7);
  ctx.font = '16px monospace';
  ctx.fillText('Hari bertahan: ' + player.day, VIEW.width / 2, 362);
  ctx.fillText('Predator dikalahkan: ' + player.kills, VIEW.width / 2, 392);
  ctx.fillText('Resource dikumpulkan: ' + player.gathered, VIEW.width / 2, 422);
  ctx.fillText('Bangunan & alat dibuat: ' + player.crafted, VIEW.width / 2, 452);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('Tekan ENTER untuk mencoba lagi', VIEW.width / 2, 540);
}
