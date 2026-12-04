'use strict';

(() => {
  const { $, text } = window.DetectiveDOM;
  const reportView = window.DetectiveReportView;
  const journalView = window.DetectiveJournalView;
  const root = $('detective');
  const embedded = new URLSearchParams(location.search).has('embedded');
  let state;
  let audit;
  let busy = false;

  async function api(path, body) {
    if (window.MemoriaRemoteAPI) return window.MemoriaRemoteAPI(path, body);
    if (window.MemoriaBrowserAPI) return window.MemoriaBrowserAPI(path, body);
    const options = { credentials: 'same-origin' };
    if (body !== undefined) {
      options.method = 'POST';
      options.headers = { 'Content-Type': 'application/json' };
      options.body = JSON.stringify(body);
    }
    const response = await fetch('/api/' + path, options);
    const data = await response.json().catch(() => null);
    if (!response.ok || !data)
      throw new Error(data?.error || 'Le serveur n’a pas pu traiter la demande.');
    return data;
  }

  function submitDecision(decision) {
    launch(
      () => api('decision', { ...version(state), ...decision }),
      decision.decision === 'accept'
        ? 'Correction appliquée et journalisée.'
        : 'Anomalie laissée à vérifier. Décision enregistrée.',
      'receipt',
    );
  }

  function render(report) {
    state = report;
    reportView.render(report, {
      embedded,
      hosted: Boolean(window.MemoriaRemoteAPI),
      onDecision: submitDecision,
    });
    journalView.renderReceipt(audit?.events ?? [], state.result_id);
  }

  function filterJournal() {
    journalView.renderHistory(audit?.events ?? []);
  }

  async function history() {
    audit = await api('audit');
    journalView.render(audit, state?.result_id);
  }

  function version(report) {
    return { result_id: report.result_id, revision: report.revision };
  }
  function setBusy(value) {
    busy = value;
    root.setAttribute('aria-busy', String(value));
    for (const button of root.querySelectorAll('button')) {
      button.disabled =
        value ||
        (!state && button.id === 'open') ||
        (button.id === 'replay' && (state?.mode === 'simulation' || replayIndex(state) === -1)) ||
        (!state?.rows.length && Boolean(button.dataset.action));
    }
  }
  async function run(task, message = '') {
    if (busy) throw new Error('Une opération est déjà en cours.');
    setBusy(true);
    try {
      render(await task());
      text('notice', message);
      try {
        await history();
      } catch {
        text('notice', `${message} Le journal n’a pas pu être actualisé.`.trim());
      }
      return state;
    } catch (error) {
      text('notice', error.message);
      throw error;
    } finally {
      setBusy(false);
    }
  }
  function launch(task, message, focusId) {
    run(task, message)
      .then(() => {
        if (focusId) {
          const target = $(focusId);
          (target.hidden ? $('notice') : target).focus();
        }
      })
      .catch(() => $('notice').focus());
  }
  function openPanel() {
    $('proof').hidden = false;
    $('open').setAttribute('aria-expanded', 'true');
    text('open', 'Fermer la vérification');
  }
  $('open').addEventListener('click', () => {
    if ($('proof').hidden) {
      openPanel();
      history().catch((e) => text('notice', e.message));
    } else {
      $('proof').hidden = true;
      $('open').setAttribute('aria-expanded', 'false');
      text('open', 'Vérifier ce résultat');
    }
  });
  $('demo').addEventListener('click', () =>
    launch(() => api('demo', {}), 'Données de démonstration rechargées. Historique conservé.'),
  );
  function replayIndex(report) {
    if (!report) return -1;
    const flagged = new Set(report.anomalies.flatMap((issue) => [issue.index, issue.original_index]));
    return report.rows.findIndex((row, index) => row.id && !flagged.has(index));
  }
  function simulate(action, index) {
    if (!state) return;
    const restored = action === 'restore';
    launch(
      () => api('simulate', { ...version(state), action, index }),
      restored
        ? 'Résultat initial restauré. Journal conservé.'
        : 'Simulation terminée. Le compteur a été recalculé.',
      restored ? 'replay' : 'dd-comparison',
    );
  }
  $('replay').addEventListener('click', () => {
    const index = replayIndex(state);
    if (index >= 0) simulate('duplicate', index);
  });
  $('reset-case').addEventListener('click', () => simulate('restore'));
  $('simulate').addEventListener('click', (event) => {
    const action = event.target.dataset.action;
    if (action) simulate(action, Number($('row').value));
  });
  $('refresh').addEventListener('click', () => history().catch((e) => text('notice', e.message)));
  $('search').addEventListener('input', filterJournal);
  $('filter').addEventListener('change', filterJournal);
  window.DataDetective = {
    load: (rows, context) => run(() => api('load', { rows, context })),
    open: openPanel,
  };
  if (embedded) {
    root.classList.add('embedded');
    $('open').hidden = true;
    $('demo').hidden = true;
    openPanel();
    setBusy(false);
  } else launch(() => api('state'));
})();
