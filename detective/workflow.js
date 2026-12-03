'use strict';

(() => {
  const { validateRows, report, simulate } =
    typeof module !== 'undefined' ? require('./engine.js') : globalThis.MemoriaDetectiveEngine;
  const demoContext = 'Catalogue complet de démonstration';

  function snapshot(rows, context, mode, id) {
    const original = validateRows(rows);
    if (typeof context !== 'string' || context.length > 1000)
      throw new Error('Contexte de filtrage invalide.');
    return {
      original,
      rows: original,
      context,
      mode,
      sourceMode: mode,
      id,
      revision: 0,
      logged: [],
      decided: [],
    };
  }

  function eventFor(state, anomaly, decision, reason, counts) {
    return {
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
  }

  function view(state, events = []) {
    const result = report(state.rows);
    const seen = new Set(state.logged);
    for (const anomaly of result.anomalies) {
      if (seen.has(anomaly.id)) continue;
      events.push(eventFor(state, anomaly, 'detected', ''));
      seen.add(anomaly.id);
    }
    return {
      state: { ...state, logged: [...seen] },
      events,
      result: {
        ...result,
        baseline: { value: state.original.length, count: state.original.length },
        context: state.context,
        mode: state.mode,
        result_id: state.id,
        revision: state.revision,
        decided: state.decided,
      },
    };
  }

  function revise(state, rows, mode = state.mode) {
    return { ...state, rows, mode, revision: state.revision + 1, logged: [], decided: [] };
  }

  function decide(state, body) {
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    const { decision } = body;
    if (!['accept', 'review'].includes(decision) || !reason || Array.from(reason).length > 500)
      throw new Error('Décision et motif obligatoires (500 caractères maximum).');
    const anomaly = report(state.rows).anomalies.find((issue) => issue.id === body.id);
    if (!anomaly || state.decided.includes(anomaly.id))
      throw new Error('Anomalie absente ou déjà traitée.');
    if (decision === 'accept' && !anomaly.proposal) throw new Error('Aucune correction proposée.');

    const before = state.rows.length;
    const estimated = anomaly.impact == null ? null : before + anomaly.impact;
    const updated =
      decision === 'accept'
        ? revise(
            state,
            state.rows.filter((_, index) => index !== anomaly.index),
          )
        : { ...state, decided: [...state.decided, anomaly.id] };
    const event = eventFor(state, anomaly, decision, reason, {
      before,
      estimated,
      after: updated.rows.length,
    });
    return view(updated, [event]);
  }

  function run(state, path, body, demo, makeId) {
    if (path === 'load') return view(snapshot(body.rows, body.context, 'snapshot', makeId()));
    if (path === 'demo' || (path === 'state' && !state))
      return view(snapshot(demo, demoContext, 'demo', makeId()));
    if (path === 'state') return view(state);
    if (!state || body.result_id !== state.id || body.revision !== state.revision)
      throw new Error('Vue périmée ; ouvrez à nouveau le résultat.');
    if (path === 'decision') return decide(state, body);
    if (path === 'simulate') {
      const restored = body.action === 'restore';
      const rows = restored ? state.original : simulate(state.rows, body.action, body.index);
      return view(revise(state, rows, restored ? state.sourceMode : 'simulation'));
    }
    throw new Error('Action inconnue.');
  }

  if (typeof module !== 'undefined') module.exports = { run };
  else globalThis.MemoriaDetectiveWorkflow = { run };
})();
