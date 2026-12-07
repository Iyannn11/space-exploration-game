// STARFALL SALVAGE — keyboard and mouse: held keys, edge-triggered presses,
// mouse position and clicks, wheel zoom. The canvas owns the listeners.

/** Attach listeners to the canvas and return the live input state. */
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(), // edge-triggered, consumed by takePressed
    mouse: { x: 0, y: 0 },
    clicked: null, // { x, y } in canvas pixels, consumed by takeClick
    wheel: 0, // accumulated wheel steps, consumed by takeWheel
  };

  const onKey = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.type === 'keydown') {
      if (!e.repeat) input.pressed.add(e.code);
      input.keys.add(e.code);
    } else {
      input.keys.delete(e.code);
    }
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  const trackMouse = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
  };
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', trackMouse);
  canvas.addEventListener('mouseup', (e) => {
    trackMouse(e);
    input.clicked = { x: input.mouse.x, y: input.mouse.y };
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheel += Math.sign(e.deltaY);
  }, { passive: false });

  return input;
}

/** The four thrust directions from WASD or the arrow keys. */
export function thrustInput(input) {
  return {
    up: input.keys.has('KeyW') || input.keys.has('ArrowUp'),
    down: input.keys.has('KeyS') || input.keys.has('ArrowDown'),
    left: input.keys.has('KeyA') || input.keys.has('ArrowLeft'),
    right: input.keys.has('KeyD') || input.keys.has('ArrowRight'),
  };
}

/** True once when a key was pressed since the last check. */
export function takePressed(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

/** The last mouse click, or null when none happened since the last check. */
export function takeClick(input) {
  const click = input.clicked;
  input.clicked = null;
  return click;
}

/** Accumulated wheel steps since the last check (positive = zoom out). */
export function takeWheel(input) {
  const steps = input.wheel;
  input.wheel = 0;
  return steps;
}
