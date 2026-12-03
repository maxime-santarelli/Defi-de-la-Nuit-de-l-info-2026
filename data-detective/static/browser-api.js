'use strict';

(() => {
  if (document.documentElement.dataset.backend !== 'browser') return;

  const { run } = window.MemoriaDetectiveWorkflow;
  const base = new URL('./', location.href);
  const journalPrefix = `memoria:detective:v1:${base.pathname}:`;
  let state;
  let demo;

  function record(events) {
    try {
      for (const event of events)
        localStorage.setItem(
          journalPrefix + crypto.randomUUID(),
          JSON.stringify({ ...event, time: new Date().toISOString() }),
        );
    } catch {
      throw new Error(
        'Le navigateur ne permet pas d’enregistrer le journal. Autorisez le stockage de ce site.',
      );
    }
  }

  function history() {
    try {
      const events = Object.keys(localStorage)
        .filter((key) => key.startsWith(journalPrefix))
        .map((key) => {
          try {
            return JSON.parse(localStorage.getItem(key));
          } catch {
            return null;
          }
        })
        .filter((event) => typeof event?.time === 'string' && typeof event.result_id === 'string')
        .sort((a, b) => b.time.localeCompare(a.time))
        .slice(0, 500);
      return { events, storage: 'browser' };
    } catch {
      throw new Error('Le journal est inaccessible dans ce navigateur.');
    }
  }

  async function loadDemo() {
    const response = await fetch(new URL('demo.json', base));
    if (!response.ok) throw new Error('Le catalogue de démonstration est inaccessible.');
    return response.json();
  }

  window.MemoriaBrowserAPI = async (path, body = {}) => {
    if (path === 'audit') return history();
    if (!demo && (path === 'demo' || (path === 'state' && !state))) demo = await loadDemo();
    const next = run(state, path, body, demo, () => crypto.randomUUID());
    record(next.events);
    state = next.state;
    return next.result;
  };
})();
