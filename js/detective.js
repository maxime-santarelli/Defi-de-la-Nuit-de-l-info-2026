'use strict';
(() => {
  const dialog = document.getElementById('dd-dialog');
  const host = document.getElementById('dd-frame-host');
  const status = document.getElementById('dd-status');
  const close = document.getElementById('dd-close');
  const launch = document.getElementById('dd-verify');
  let origin;
  let currentFrame;

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function closeOnEscape(event) {
    if (event.key === 'Escape') dialog.close();
  }

  function open(snapshot, trigger) {
    if (dialog.open) return;
    origin = trigger;
    const localHint =
      'Lancez le serveur avec python data-detective/server.py, puis ouvrez http://127.0.0.1:8080.';
    dialog.showModal();
    close.focus();
    if (location.protocol === 'file:') {
      showStatus(localHint);
      return;
    }

    showStatus('Chargement de Data Detective…');
    const frame = document.createElement('iframe');
    frame.title = 'Vérification des archives avec Data Detective';
    frame.hidden = true;
    currentFrame = frame;
    frame.addEventListener(
      'load',
      async () => {
        if (currentFrame !== frame) return;
        try {
          const detective = frame.contentWindow?.DataDetective;
          if (!detective) {
            showStatus(localHint);
            return;
          }
          const frameRoot = frame.contentDocument.documentElement;
          for (const setting of ['large-text', 'high-contrast']) {
            frameRoot.classList.toggle(setting, document.documentElement.classList.contains(setting));
          }
          await detective.load(snapshot.rows, snapshot.context);
          if (currentFrame !== frame) return;
          frame.contentDocument?.addEventListener('keydown', closeOnEscape);
          frame.hidden = false;
          showStatus('');
        } catch (error) {
          if (currentFrame === frame)
            showStatus(error.message || 'Impossible de charger la vérification.');
        }
      },
      { once: true },
    );
    const fromSourceDirectory = new URL('.', location.href).pathname.endsWith('/memoria/');
    frame.src = fromSourceDirectory ? '../data-detective/static/?embedded=1' : 'detective/?embedded=1';
    host.append(frame);
  }

  dialog.addEventListener('close', () => {
    currentFrame?.remove();
    currentFrame = null;
    origin?.focus();
    origin = null;
  });
  close.addEventListener('click', () => dialog.close());
  launch.addEventListener('click', () => open(window.MemoriaUI.auditSnapshot(), launch));

  window.MemoriaDetective = { open };
})();
