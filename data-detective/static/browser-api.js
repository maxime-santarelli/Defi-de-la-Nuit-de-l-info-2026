'use strict';

(() => {
  if (document.documentElement.dataset.backend !== 'browser') return;

  const { validateRows, report, simulate } = window.MemoriaDetectiveEngine;
  const base = new URL('./', location.href);
  const journalPrefix = `memoria:detective:v1:${base.pathname}:`;
  const demoContext = 'Catalogue complet de démonstration';
  let state;
  let demo;

  function record(anomaly, decision, reason, counts) {
    const now = new Date();
    const event = {
      time: now.toISOString(),
      result_id: state.id,
      revision: state.revision,
      context: state.context,
      mode: state.mode,
      anomaly: anomaly.title,
      anomaly_id: anomaly.id,
      old: { ...anomaly.data },
      new: anomaly.proposal,
      decision,
      reason,
      impact: anomaly.impact,
      ...(counts ? { counts } : {}),
    };
    try {
      localStorage.setItem(journalPrefix + crypto.randomUUID(), JSON.stringify(event));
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

  function view() {
    const result = report(state.rows);
    for (const anomaly of result.anomalies) {
      if (state.logged.has(anomaly.id)) continue;
      record(anomaly, 'detected', '');
      state.logged.add(anomaly.id);
    }
    return {
      ...result,
      baseline: { value: state.original.length, count: state.original.length },
      context: state.context,
      mode: state.mode,
      result_id: state.id,
      revision: state.revision,
      decided: [...state.decided],
    };
  }

  function load(rows, context, mode) {
    const original = validateRows(rows);
    if (typeof context !== 'string' || context.length > 1000)
      throw new Error('Contexte de filtrage invalide.');
    state = {
      original,
      rows: original.map((row) => ({ ...row })),
      context,
      mode,
      sourceMode: mode,
      id: crypto.randomUUID(),
      revision: 0,
      logged: new Set(),
      decided: new Set(),
    };
    return view();
  }

  function revise(rows) {
    state.rows = rows;
    state.revision += 1;
    state.logged.clear();
    state.decided.clear();
  }

  function decide(body) {
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    const { decision } = body;
    if (!['accept', 'review'].includes(decision) || !reason || Array.from(reason).length > 500)
      throw new Error('Décision et motif obligatoires (500 caractères maximum).');
    const anomaly = report(state.rows).anomalies.find((issue) => issue.id === body.id);
    if (!anomaly || state.decided.has(anomaly.id)) throw new Error('Anomalie absente ou déjà traitée.');
    if (decision === 'accept' && !anomaly.proposal) throw new Error('Aucune correction proposée.');
    const before = state.rows.length;
    const estimated = anomaly.impact == null ? null : before + anomaly.impact;
    const rows =
      decision === 'accept' ? state.rows.filter((_, index) => index !== anomaly.index) : state.rows;
    record(anomaly, decision, reason, { before, estimated, after: rows.length });
    if (decision === 'accept') revise(rows);
    else state.decided.add(anomaly.id);
  }

  async function loadDemo() {
    if (!demo) {
      const response = await fetch(new URL('demo.json', base));
      if (!response.ok) throw new Error('Le catalogue de démonstration est inaccessible.');
      demo = await response.json();
    }
    return load(demo, demoContext, 'demo');
  }

  window.MemoriaBrowserAPI = async (path, body = {}) => {
    if (path === 'audit') return history();
    if (path === 'load') return load(body.rows, body.context, 'snapshot');
    if (path === 'demo' || (path === 'state' && !state)) return loadDemo();
    if (path === 'state') return view();
    if (!state || body.result_id !== state.id || body.revision !== state.revision)
      throw new Error('Vue périmée ; ouvrez à nouveau le résultat.');
    if (path === 'decision') decide(body);
    else if (path === 'simulate') {
      const restored = body.action === 'restore';
      revise(
        restored
          ? state.original.map((row) => ({ ...row }))
          : simulate(state.rows, body.action, body.index),
      );
      state.mode = restored ? state.sourceMode : 'simulation';
    } else throw new Error('Action inconnue.');
    return view();
  };
})();
