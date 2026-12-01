// Ember Isle — input. Keyboard state plus mouse clicks, translated into
// world coordinates. The game loop polls `keys` every frame; clicks arrive
// as events the loop consumes through `takeClick()`.
window.EmberInput = (function () {
  const keys = { up: false, down: false, left: false, right: false };
  let clickQueue = [];
  let keyQueue = [];
  let mouseDown = false;
  let canvas = null;
  let onFirstGesture = null;

  const KEYMAP = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
  };

  function attach(canvasEl, gestureCallback) {
    canvas = canvasEl;
    onFirstGesture = gestureCallback || null;

    window.addEventListener('keydown', function (e) {
      if (onFirstGesture) onFirstGesture();
      const dir = KEYMAP[e.code];
      if (dir) {
        keys[dir] = true;
        e.preventDefault();
        return;
      }
      // Action keys are queued once per press (no auto-repeat).
      if (!e.repeat && ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyF', 'KeyQ', 'KeyM', 'KeyR', 'Enter', 'Space'].indexOf(e.code) !== -1) {
        keyQueue.push(e.code);
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', function (e) {
      const dir = KEYMAP[e.code];
      if (dir) keys[dir] = false;
    });
    canvasEl.addEventListener('mousedown', function (e) {
      if (onFirstGesture) onFirstGesture();
      mouseDown = true;
      clickQueue.push(toWorld(e));
    });
    window.addEventListener('mouseup', function () {
      mouseDown = false;
    });
    canvasEl.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });
    window.addEventListener('blur', function () {
      keys.up = keys.down = keys.left = keys.right = false;
    });
  }

  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  return {
    attach: attach,
    keys: keys,
    isMouseDown: function () {
      return mouseDown;
    },
    takeClick: function () {
      return clickQueue.shift() || null;
    },
    takeKey: function () {
      return keyQueue.shift() || null;
    },
    clearQueues: function () {
      clickQueue = [];
      keyQueue = [];
    },
  };
})();
