// Emberwild — crafting: the recipes, what they cost, and what they build.
// Gathering only matters because it answers a danger: fire holds the night
// back, walls hold the wolves back, a shelter heals, a spear ends a fight.
import { CRAFT } from './config.js';
import { placeStructure } from './world.js';

export const RECIPES = [
  {
    id: 'campfire',
    name: 'Api Unggun',
    desc: 'Cahaya + hangat. Serigala menjauh, luka pulih di dekatnya.',
    cost: CRAFT.campfire,
    structure: 'campfire',
  },
  {
    id: 'wall',
    name: 'Dinding Kayu',
    desc: 'Penghalang kokoh. Serigala tidak bisa lewat.',
    cost: CRAFT.wall,
    structure: 'wall',
  },
  {
    id: 'shelter',
    name: 'Tempat Berlindung',
    desc: 'Berteduh dari hujan dan dingin. Hangat pulih cepat.',
    cost: CRAFT.shelter,
    structure: 'shelter',
  },
  {
    id: 'spear',
    name: 'Tombak Tajam',
    desc: 'Serangan 2x lebih kuat. Sekali buat, dipakai selamanya.',
    cost: CRAFT.spear,
    structure: null,
  },
  {
    id: 'torch',
    name: 'Obor',
    desc: 'Cahaya kecil yang ikut berjalan bersamamu di malam hari.',
    cost: CRAFT.torch,
    structure: null,
  },
  {
    id: 'bow',
    name: 'Busur Rimba',
    desc: 'Serang dari jauh dengan [G]. Panah dibuat terpisah.',
    cost: CRAFT.bow,
    structure: null,
  },
  {
    id: 'arrows',
    name: 'Anak Panah ×5',
    desc: '1 Kayu jadi 5 panah. Butuh busur dulu.',
    cost: CRAFT.arrows,
    structure: null,
  },
  {
    id: 'golok',
    name: 'Golok Rimba',
    desc: 'Tebasan cepat dan lebar. Damage 1.5, ayunan lebih cepat dari tombak.',
    cost: CRAFT.golok,
    structure: null,
  },
];

/** True when the player can afford `recipe` right now. */
export function canAfford(player, recipe) {
  for (const [resource, amount] of Object.entries(recipe.cost)) {
    if ((player.inventory[resource] || 0) < amount) return false;
  }
  return true;
}

/** Spend the recipe's cost out of the player's inventory. */
export function spendCost(player, recipe) {
  for (const [resource, amount] of Object.entries(recipe.cost)) {
    player.inventory[resource] -= amount;
  }
}

/**
 * Craft `recipeId` for the player. Structures land in front of the player;
 * gear goes straight into the pack. Returns {ok, message} for the HUD.
 */
export function craftRecipe(world, player, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, message: 'Resep tidak dikenal.' };
  if (recipeId === 'spear' && player.hasSpear) return { ok: false, message: 'Kamu sudah punya tombak.' };
  if (recipeId === 'torch' && player.hasTorch) return { ok: false, message: 'Kamu sudah membawa obor.' };
  if (recipeId === 'bow' && player.hasBow) return { ok: false, message: 'Kamu sudah punya busur.' };
  if (recipeId === 'arrows' && !player.hasBow) return { ok: false, message: 'Butuh busur dulu!' };
  if (recipeId === 'golok' && player.hasGolok) return { ok: false, message: 'Kamu sudah punya golok.' };
  if (recipeId === 'campfire' && world.structures.some((s) => s.kind === 'campfire')) {
    return { ok: false, message: 'Api unggun sudah menyala.' };
  }
  if (recipeId === 'shelter' && world.structures.some((s) => s.kind === 'shelter')) {
    return { ok: false, message: 'Tempat berlindung sudah ada.' };
  }
  if (recipeId === 'wall' && world.structures.filter((s) => s.kind === 'wall').length >= 4) {
    return { ok: false, message: 'Cukup dinding untuk sekarang.' };
  }
  if (!canAfford(player, recipe)) return { ok: false, message: 'Resource tidak cukup!' };
  spendCost(player, recipe);
  player.crafted += 1;
  if (recipe.structure) {
    // Try several spots around the player; the ground right in front is
    // often blocked by the very tree just felled.
    const spots = [
      [44, 30], [-44, 30], [0, 64], [0, -64], [64, 0], [-64, 0],
      [48, -44], [-48, -44], [70, 60], [-70, 60],
    ];
    let built = null;
    for (const [ox, oy] of spots) {
      built = placeStructure(world, recipe.structure, player.x + ox, player.y + oy);
      if (built) break;
    }
    if (!built) {
      // Refund when there is no room to build.
      for (const [resource, amount] of Object.entries(recipe.cost)) player.inventory[resource] += amount;
      player.crafted -= 1;
      return { ok: false, message: 'Tidak ada ruang di sini!' };
    }
    return { ok: true, message: recipe.name + ' dibangun!', x: built.x, y: built.y };
  }
  if (recipeId === 'spear') player.hasSpear = true;
  if (recipeId === 'torch') player.hasTorch = true;
  if (recipeId === 'bow') player.hasBow = true;
  if (recipeId === 'golok') player.hasGolok = true;
  if (recipeId === 'arrows') {
    player.inventory.arrow += 5;
    return { ok: true, message: 'Anak Panah ×5 dibuat!' };
  }
  return { ok: true, message: recipe.name + ' dibuat!' };
}

/** One-line cost text for the craft menu, e.g. "5 Kayu · 3 Batu". */
export function costText(recipe) {
  const names = { wood: 'Kayu', stone: 'Batu', berry: 'Beri', fang: 'Taring', meat: 'Daging', arrow: 'Panah' };
  return Object.entries(recipe.cost)
    .map(([resource, amount]) => amount + ' ' + names[resource])
    .join(' · ');
}
