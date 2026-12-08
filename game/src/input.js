// Keyboard state: which keys are held, and which were pressed since the last frame.

const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  pass: ['KeyK', 'KeyZ'],
  shoot: ['KeyJ', 'KeyX'],
  pause: ['KeyP'],
  mute: ['KeyM'],
  start: ['Enter', 'NumpadEnter'],
};

/** Every key the game uses, so the page can stop the browser scrolling on them. */
const OWNED = new Set(Object.values(KEYS).flat());

export function createInput(target = window) {
  const held = new Set();
  const pressed = new Set();

  const onDown = (event) => {
    if (!OWNED.has(event.code)) return;
    event.preventDefault();
    if (!held.has(event.code)) pressed.add(event.code);
    held.add(event.code);
  };
  const onUp = (event) => {
    held.delete(event.code);
  };
  const onBlur = () => {
    held.clear();
  };

  target.addEventListener('keydown', onDown);
  target.addEventListener('keyup', onUp);
  target.addEventListener('blur', onBlur);

  const any = (name, set) => KEYS[name].some((code) => set.has(code));

  return {
    /** True while one of the action's keys is down. */
    held: (name) => any(name, held),
    /** True on the frame the action's key went down. */
    hit: (name) => any(name, pressed),
    /** The movement stick: -1, 0 or 1 on each axis. */
    axisX: () => (any('right', held) ? 1 : 0) - (any('left', held) ? 1 : 0),
    axisY: () => (any('down', held) ? 1 : 0) - (any('up', held) ? 1 : 0),
    /** Call once per frame after the game has read the input. */
    endFrame: () => pressed.clear(),
    dispose: () => {
      target.removeEventListener('keydown', onDown);
      target.removeEventListener('keyup', onUp);
      target.removeEventListener('blur', onBlur);
    },
  };
}
