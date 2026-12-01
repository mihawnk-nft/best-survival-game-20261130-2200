// Emberwild — touch controls: a virtual joystick (left thumb) + action
// buttons (right thumb) for phones. Only shown on touch devices; desktop
// keyboard play is untouched. Buttons feed the SAME input paths as the keys
// (pressed map for one-shot actions, level flags for hold actions), so no
// movement or combat logic is duplicated anywhere.
const JOY_RADIUS = 52;

const CSS = [
  '.ew-touch { position: fixed; z-index: 10; touch-action: none; user-select: none; -webkit-user-select: none; }',
  '.ew-joy { left: 18px; bottom: 18px; width: 140px; height: 140px; border-radius: 50%; background: rgba(255,255,255,0.10); border: 2px solid rgba(255,255,255,0.28); }',
  '.ew-knob { position: absolute; left: 50%; top: 50%; width: 58px; height: 58px; margin: -29px 0 0 -29px; border-radius: 50%; background: rgba(255,255,255,0.35); border: 2px solid rgba(255,255,255,0.55); }',
  '.ew-btns { right: 16px; bottom: 16px; display: grid; grid-template-columns: 68px 68px; gap: 10px; }',
  '.ew-btn { width: 68px; height: 68px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.45); background: rgba(12,14,22,0.55); color: #fff; font: bold 11px monospace; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; }',
  '.ew-btn .em { font-size: 22px; line-height: 1; }',
  '.ew-btn:active { background: rgba(255,210,62,0.55); }',
  '.ew-btn.wide { grid-column: 1 / -1; width: auto; height: 52px; border-radius: 26px; flex-direction: row; gap: 8px; }',
].join('\n');

/** The action buttons, right thumb cluster. `hold` feeds a level flag,
 * `press` feeds the one-shot pressed map — exactly like its keyboard key. */
const BUTTONS = [
  { label: 'Kumpul', emoji: '🌿', action: 'gather', kind: 'hold' },
  { label: 'Serang', emoji: '⚔️', action: 'attack', kind: 'press' },
  { label: 'Tembak', emoji: '🏹', action: 'shoot', kind: 'press' },
  { label: 'Makan', emoji: '🍖', action: 'eat', kind: 'press' },
  { label: 'Craft', emoji: '⚒️', action: 'craft', kind: 'press', wide: true },
];

/** One press of `action`, exactly as a keydown would queue it. */
function queuePress(input, action) {
  input.pressed.set(action, (input.pressed.get(action) || 0) + 1);
}

/**
 * Build the touch overlay and wire it to `input`. Returns true when the
 * overlay is on screen (touch device), false on desktop (nothing built).
 */
export function setupTouchControls(input) {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (!coarse && !('ontouchstart' in window)) return false;

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  // --- Joystick: drag anywhere in the base; the knob follows the finger. ---
  const joy = document.createElement('div');
  joy.className = 'ew-touch ew-joy';
  const knob = document.createElement('div');
  knob.className = 'ew-knob';
  joy.appendChild(knob);
  document.body.appendChild(joy);

  let joyPointer = null;
  let joyCenter = null;

  const setMove = (dx, dy) => {
    // A small dead zone so a resting thumb does not drift the player.
    input.left = dx < -12;
    input.right = dx > 12;
    input.up = dy < -12;
    input.down = dy > 12;
  };

  const joyMove = (e) => {
    if (e.pointerId !== joyPointer) return;
    let dx = e.clientX - joyCenter.x;
    let dy = e.clientY - joyCenter.y;
    const len = Math.hypot(dx, dy);
    if (len > JOY_RADIUS) {
      dx = (dx / len) * JOY_RADIUS;
      dy = (dy / len) * JOY_RADIUS;
    }
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    setMove(dx, dy);
  };

  const joyEnd = (e) => {
    if (e.pointerId !== joyPointer) return;
    joyPointer = null;
    joyCenter = null;
    knob.style.transform = '';
    setMove(0, 0);
  };

  joy.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joyPointer = e.pointerId;
    const rect = joy.getBoundingClientRect();
    joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    joy.setPointerCapture(e.pointerId);
    joyMove(e);
  });
  joy.addEventListener('pointermove', joyMove);
  joy.addEventListener('pointerup', joyEnd);
  joy.addEventListener('pointercancel', joyEnd);

  // --- Action buttons. ---
  const wrap = document.createElement('div');
  wrap.className = 'ew-touch ew-btns';
  for (const b of BUTTONS) {
    const el = document.createElement('div');
    el.className = 'ew-btn' + (b.wide ? ' wide' : '');
    const em = document.createElement('span');
    em.className = 'em';
    em.textContent = b.emoji;
    const tx = document.createElement('span');
    tx.textContent = b.label;
    el.appendChild(em);
    el.appendChild(tx);
    if (b.kind === 'hold') {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        input[b.action] = true;
      });
      const release = (e) => {
        e.preventDefault();
        input[b.action] = false;
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('pointerleave', release);
    } else {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        queuePress(input, b.action);
      });
    }
    wrap.appendChild(el);
  }
  document.body.appendChild(wrap);
  return true;
}
