'use strict';
(() => {
  function bindMovementPad(root, held) {
    for (const button of root.querySelectorAll('[data-move]')) {
      const key = button.dataset.move;
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        held.add(key);
      });
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) {
        button.addEventListener(name, () => held.delete(key));
      }
      button.addEventListener('keydown', (event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        held.add(key);
      });
      button.addEventListener('keyup', (event) => {
        if (event.key === ' ' || event.key === 'Enter') held.delete(key);
      });
    }
  }

  function bind({ root, canvas, canMove, canExit, onExit, onInteract, turnView }) {
    const keys = new Set();
    const held = new Set();
    let drag = null;

    const movementKeys = new Set([
      'z',
      'q',
      's',
      'd',
      'w',
      'a',
      'arrowup',
      'arrowdown',
      'arrowleft',
      'arrowright',
    ]);
    function handleKeyDown(event) {
      if (!canExit()) return;
      const key = event.key.toLowerCase();
      if (key === 'escape' && document.pointerLockElement !== canvas) {
        onExit();
        return;
      }
      if (!canMove() || event.target.tagName === 'SELECT') return;
      if (key !== 'e' && !movementKeys.has(key)) return;
      event.preventDefault();
      if (movementKeys.has(key)) keys.add(key);
      else if (!event.repeat) onInteract();
    }

    function release() {
      keys.clear();
      held.clear();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      drag = null;
    }

    function bindPointer() {
      canvas.addEventListener('pointerdown', (event) => {
        if (!canMove() || document.pointerLockElement === canvas) return;
        canvas.setPointerCapture(event.pointerId);
        drag = { x: event.clientX, y: event.clientY };
        canvas.focus();
      });
      canvas.addEventListener('pointermove', (event) => {
        if (!canMove() || !drag) return;
        turnView(event.clientX - drag.x, event.clientY - drag.y, 0.006);
        drag = { x: event.clientX, y: event.clientY };
      });
      for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        canvas.addEventListener(name, () => {
          drag = null;
        });
      }
      document.addEventListener('mousemove', (event) => {
        if (canMove() && document.pointerLockElement === canvas) {
          turnView(event.movementX, event.movementY, 0.0025);
        }
      });
    }

    async function lockPointer() {
      try {
        await canvas.requestPointerLock?.();
      } catch {
        // The scene remains operable by dragging if capture is unavailable.
      }
      canvas.focus();
    }

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
    window.addEventListener('blur', release);
    bindPointer();
    bindMovementPad(root, held);

    return {
      release,
      lockPointer,
      pressed: (names) => names.some((name) => keys.has(name) || held.has(name)),
    };
  }

  window.MemoriaMuseumControls = { bind };
})();
