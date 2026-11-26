// Input: one job — keyboard + mouse into a control shape: pitch (-1..1),
// held throttle keys, plus discrete actions (pause, confirm, course, ...).
export function createInput(canvas, handlers) {
  const keys = new Set();

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyP' || e.code === 'Escape') handlers.onPause();
    if (e.code === 'Space' || e.code === 'Enter') handlers.onConfirm();
    if (e.code === 'Digit1') handlers.onCourse(0);
    if (e.code === 'Digit2') handlers.onCourse(1);
    if (e.code === 'Digit3') handlers.onCourse(2);
    if (e.code === 'KeyR') handlers.onRestart();
    if (e.code === 'KeyT') handlers.onTitle();
    if (e.code === 'KeyM') handlers.onMute();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    handlers.onClick((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
  });

  function pitch() {
    let p = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) p += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) p -= 1;
    return p;
  }

  return {
    // Throttle is a lever, not a button: holding D/A moves it continuously
    // (the game loop owns the value); pitch is read directly.
    read() {
      return {
        pitch: pitch(),
        throttleUp: keys.has('KeyD') || keys.has('ArrowRight'),
        throttleDown: keys.has('KeyA') || keys.has('ArrowLeft'),
      };
    },
  };
}
