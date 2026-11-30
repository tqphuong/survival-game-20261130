// Keyboard + mouse input, kept apart from the game logic so the controls
// are one small file to read.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // keys pressed since last poll (edge trigger)
  const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, clicked: false, down: false };

  const keyName = (event) => {
    const k = event.key;
    if (k === ' ') return 'space';
    return k.length === 1 ? k.toLowerCase() : k.toLowerCase();
  };

  window.addEventListener('keydown', (event) => {
    const name = keyName(event);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(name) || name === 'space') {
      event.preventDefault();
    }
    if (!keys.has(name)) pressed.add(name);
    keys.add(name);
  });
  window.addEventListener('keyup', (event) => keys.delete(keyName(event)));
  window.addEventListener('blur', () => { keys.clear(); mouse.down = false; });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  return {
    keys,
    mouse,
    isDown(name) { return keys.has(name); },
    // True once per physical press; callers consume it each frame.
    wasPressed(name) { return pressed.has(name); },
    consumePressed() { pressed.clear(); },
    consumeClick() { const c = mouse.clicked; mouse.clicked = false; return c; },
    moveAxis() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
  };
}
