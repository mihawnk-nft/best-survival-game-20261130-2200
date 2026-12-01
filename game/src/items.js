// Emberwild — inventory: what the player carries, and the floating pickup
// toasts that say what just landed in the pack.
export const ITEM_NAMES = {
  wood: 'Kayu',
  stone: 'Batu',
  berry: 'Beri',
  meat: 'Daging',
  fang: 'Taring',
  arrow: 'Panah',
};

export const ITEM_COLORS = {
  wood: '#a4713a',
  stone: '#9a9aa2',
  berry: '#c33d5e',
  meat: '#c96a4a',
  fang: '#e8e4d8',
  arrow: '#d8c49a',
};

/** The six inventory slots, in the order the HUD shows them. */
export const INVENTORY_SLOTS = ['wood', 'stone', 'berry', 'meat', 'fang', 'arrow'];

/** A fresh toast list (floating "+1 Kayu" notes over the world). */
export function createToasts() {
  return [];
}

/** Add a floating note at world position (x, y). */
export function addToast(toasts, text, x, y, color) {
  toasts.push({ text, x, y, life: 1.4, maxLife: 1.4, color: color || '#ffffff' });
}

/** Age the toasts; drop the spent ones. */
export function updateToasts(toasts, dt) {
  for (let i = toasts.length - 1; i >= 0; i -= 1) {
    const t = toasts[i];
    t.life -= dt;
    t.y -= 26 * dt;
    if (t.life <= 0) toasts.splice(i, 1);
  }
}
