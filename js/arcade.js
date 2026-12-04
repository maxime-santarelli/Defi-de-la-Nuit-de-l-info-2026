'use strict';

(() => {
  const dialog = document.getElementById('arcade-dialog');
  const frame = document.getElementById('arcade-frame');
  const exit = document.getElementById('arcade-exit');
  const gameUrl = document.getElementById('arcade-link').href;
  let onExit;

  function finish() {
    if (dialog.open || !onExit) return;
    const callback = onExit;
    onExit = undefined;
    frame.removeAttribute('src');
    callback();
  }

  function close() {
    if (!dialog.open) return;
    dialog.close();
    finish();
  }

  function open(callback) {
    if (dialog.open) return;
    onExit = callback;
    dialog.showModal();
    frame.src = gameUrl;
  }

  function exitOnEscape(event) {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  }

  exit.addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('close', finish);
  frame.addEventListener('load', () => {
    if (!dialog.open) return;
    frame.contentDocument?.addEventListener('keydown', exitOnEscape, { capture: true });
    if (document.activeElement === exit) frame.focus();
  });

  window.MemoriaArcade = { open, close, isOpen: () => dialog.open };
})();
