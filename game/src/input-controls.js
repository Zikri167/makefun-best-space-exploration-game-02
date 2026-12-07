// Keyboard and mouse input: held keys drive flight, tapped keys arrive as
// one-shot presses, clicks report in canvas coordinates.

export function createInput(canvas) {
  const held = new Set();
  const pressedQueue = [];
  const input = {
    thrust: false, reverse: false, left: false, right: false,
    boost: false, brake: false, jump: false,
    click: null, mouseX: 0, mouseY: 0, anyKey: false,
    consumePress(code) {
      const idx = pressedQueue.indexOf(code);
      if (idx === -1) return false;
      pressedQueue.splice(idx, 1);
      return true;
    },
    clearPresses() {
      pressedQueue.length = 0;
    },
  };

  function refreshHeld() {
    input.thrust = held.has('KeyW') || held.has('ArrowUp');
    input.reverse = held.has('KeyS') || held.has('ArrowDown');
    input.left = held.has('KeyA') || held.has('ArrowLeft');
    input.right = held.has('KeyD') || held.has('ArrowRight');
    input.boost = held.has('ShiftLeft') || held.has('ShiftRight');
    input.brake = held.has('Space');
    input.jump = held.has('KeyW') || held.has('ArrowUp');
    input.anyKey = held.size > 0;
  }

  window.addEventListener('keydown', (event) => {
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressedQueue.push(event.code);
    held.add(event.code);
    refreshHeld();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    refreshHeld();
  });
  window.addEventListener('blur', () => {
    held.clear();
    refreshHeld();
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    return { x, y };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    input.click = { x: p.x, y: p.y, at: performance.now() };
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

export const CONTROL_HELP_LINES = [
  ['W / ↑', 'Thrust (drive on surface)'],
  ['A D / ← →', 'Turn ship / steer rover'],
  ['Shift', 'Boost (burns fuel fast)'],
  ['Space', 'Brake — kills drift'],
  ['E', 'Fire scan pulse'],
  ['L', 'Land / lift off / dock'],
  ['Click world', 'Plot course + fuel estimate'],
  ['Enter', 'Engage autopilot on course'],
  ['M', 'Sector chart'],
  ['Tab', 'Expedition atlas'],
  ['P', 'Pause'],
  ['0', 'Mute sound'],
  ['H', 'Help overlay'],
  ['R', 'Restart mission'],
];
