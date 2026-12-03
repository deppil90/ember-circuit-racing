// Keyboard and mouse input. Arrows or WASD drive, Enter starts, R restarts,
// M mutes, P or Escape pauses. Mouse clicks are reported with canvas
// coordinates so the menus can use real buttons.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let click = null;

  const keyName = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    return e.key.toLowerCase();
  };

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (!e.repeat) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  });

  return {
    // Steering: -1 left, +1 right, from arrows or A/D.
    get steer() {
      const left = keys.has('arrowleft') || keys.has('a') ? 1 : 0;
      const right = keys.has('arrowright') || keys.has('d') ? 1 : 0;
      return right - left;
    },
    get throttle() {
      return keys.has('arrowup') || keys.has('w');
    },
    get brake() {
      return keys.has('arrowdown') || keys.has('s');
    },
    // True once for the frame the key went down; the game clears it.
    wasPressed(name) {
      return pressed.has(name);
    },
    consumePressed() {
      pressed.clear();
    },
    // The latest mouse click in canvas pixels, or null. The game clears it.
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
  };
}
