// Emberwild — input: keyboard state plus mouse clicks, edge-triggered actions,
// and the keys the game teaches on its title screen.
export const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  gather: ['KeyE'],
  attack: ['KeyF'],
  shoot: ['KeyG'],
  craft: ['KeyC'],
  eat: ['KeyQ'],
  pause: ['KeyP', 'Escape'],
  confirm: ['Enter', 'Space'],
  mute: ['KeyM'],
};

/** Fresh input state; `held` is level-triggered, `pressed` fires once per keydown. */
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    gather: false,
    attack: false,
    shoot: false,
    craft: false,
    eat: false,
    pause: false,
    confirm: false,
    mute: false,
    pressed: new Map(),
    /** Raw KeyboardEvent.code values pressed this frame (for digit keys). */
    pressedCodes: new Map(),
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
    mouseDown: false,
  };
}

function actionFor(code) {
  for (const [action, codes] of Object.entries(KEYS)) {
    if (codes.includes(code)) return action;
  }
  return null;
}

/** Wire keyboard + mouse listeners onto `element` (the canvas). */
export function attachInput(input, element) {
  window.addEventListener('keydown', (event) => {
    // Count presses, don't just flag them: two quick presses of one key that
    // land inside a single frame must still count as two.
    if (!event.repeat) input.pressedCodes.set(event.code, (input.pressedCodes.get(event.code) || 0) + 1);
    const action = actionFor(event.code);
    if (!action) return;
    if (['up', 'down', 'left', 'right', 'confirm'].includes(action)) event.preventDefault();
    if (!event.repeat) {
      input.pressed.set(action, (input.pressed.get(action) || 0) + 1);
      if (action === 'attack' || action === 'eat' || action === 'shoot' || action === 'craft' || action === 'pause' || action === 'mute' || action === 'confirm') {
        input[action] = true;
      }
    }
    if (['up', 'down', 'left', 'right', 'gather'].includes(action)) input[action] = true;
  });
  window.addEventListener('keyup', (event) => {
    const action = actionFor(event.code);
    if (action) input[action] = false;
  });
  element.addEventListener('mousemove', (event) => {
    const rect = element.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * 720;
  });
  element.addEventListener('mousedown', (event) => {
    input.mouseDown = true;
    input.mouseClicked = true;
    const rect = element.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * 720;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.gather = false;
  });
}

/** Consume one pending press; true only on the frame the key went down. */
export function consumePress(input, action) {
  const n = input.pressed.get(action) || 0;
  if (n > 0) {
    input.pressed.set(action, n - 1);
    return true;
  }
  return false;
}

/** Take every pending press of `action` and return how many there were. */
export function consumeCount(input, action) {
  const n = input.pressed.get(action) || 0;
  input.pressed.delete(action);
  return n;
}

/** Take every pending press of a raw key `code` and return how many. */
export function consumeCodeCount(input, code) {
  const n = input.pressedCodes.get(code) || 0;
  input.pressedCodes.delete(code);
  return n;
}

/** Clear every one-shot flag at the end of a frame. */
export function endFrameInput(input) {
  input.pressed.clear();
  input.pressedCodes.clear();
  input.attack = false;
  input.eat = false;
  input.shoot = false;
  input.craft = false;
  input.pause = false;
  input.confirm = false;
  input.mute = false;
  input.mouseClicked = false;
}
