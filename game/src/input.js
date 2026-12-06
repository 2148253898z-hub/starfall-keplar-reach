// Keyboard and mouse input for STARFALL. The game reads this one object every step:
// a thrust vector, brake, scan, and edge-triggered actions (dock, pause, mute, restart).
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    tx: 0,
    ty: 0,
    brake: false,
    scan: false,
    dockPressed: false, // consumed by the loop once read
    pausePressed: false,
    mutePressed: false,
    restartPressed: false,
    startPressed: false,
    waypoint: null, // { x, y } in galaxy coordinates, set by a click
    clickWorld: null, // the galaxy point of the latest click, for the loop to convert
    anyKey: false,
  };

  function recompute() {
    let tx = 0;
    let ty = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) tx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) tx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ty -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) ty += 1;
    input.tx = tx;
    input.ty = ty;
    input.brake = keys.has('Space');
    input.scan = keys.has('KeyE');
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    input.anyKey = true;
    if (event.code === 'KeyE') input.dockPressed = true;
    if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    if (event.code === 'KeyR') input.restartPressed = true;
    if (event.code === 'Enter' || event.code === 'Space') input.startPressed = true;
    recompute();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    recompute();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    recompute();
  });

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickWorld = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    input.anyKey = true;
  });

  return input;
}
