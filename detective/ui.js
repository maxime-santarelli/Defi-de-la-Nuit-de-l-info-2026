'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const root = $('detective');
  const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  const decisions = { detected: 'Détectée', accept: 'Acceptée', review: 'À vérifier' };
  const eras = new Map([
    ['real', 'Fait documenté'],
    ['future', 'Futur imaginé'],
  ]);
  const modes = {
    demo: 'Catalogue complet de démonstration',
    snapshot: 'Instantané transmis par l’application',
    simulation: 'Simulation sur une copie',
  };
  let state;
  let events = [];
  let busy = false;

  function text(id, value) {
    $(id).textContent = value;
  }
  function archiveCount(value) {
    return value == null
      ? 'Indéterminé'
      : `${number.format(value)} archive${Math.abs(value) === 1 ? '' : 's'}`;
  }
  function display(value) {
    if (value == null) return '—';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }
  function element(tag, value, className) {
    const node = document.createElement(tag);
    if (value != null) node.textContent = value;
    if (className) node.className = className;
    return node;
  }
  function tableRow(parent, values, evidence = false) {
    const row = element('tr');
    if (evidence) row.classList.add('evidence-row');
    for (const value of values) {
      const cell = element('td');
      cell.append(value instanceof Node ? value : display(value));
      row.append(cell);
    }
    parent.append(row);
  }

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

  function steps(calculation) {
    const lines = `${number.format(calculation.count)} ligne${calculation.count === 1 ? '' : 's'}`;
    return `${lines} × 1 = ${archiveCount(calculation.value)}`;
  }

  function renderSummary(report) {
    text('result', archiveCount(report.raw.value));
    const hosted = Boolean(window.MemoriaRemoteAPI);
    text(
      'mode',
      hosted && report.mode === 'snapshot'
        ? 'Contrôle par le serveur Data Detective'
        : modes[report.mode] || report.mode,
    );
    $('mode').hidden = embedded && report.mode === 'snapshot' && !hosted;
    text('context', report.context || '');
    text('resultid', `Réf. ${report.result_id} · version ${report.revision}`);
    text('quality', report.quality == null ? '—' : `${report.quality} %`);
    text('count', report.anomalies.length);
    text('pending', report.unresolved ? `${report.unresolved} à vérifier à la source` : '');
    $('pending').hidden = !report.unresolved;
    text('baseline', archiveCount(report.baseline.value));
    text('steps', steps(report.raw));
    renderComparison(report);
  }

  function renderComparison(report) {
    const simulated = report.mode === 'simulation';
    const duplicate = report.anomalies.find(
      (issue) => issue.type === 'duplicate' && Number.isInteger(issue.original_index),
    );
    $('dd-comparison').hidden = !simulated;
    $('reset-case').hidden = !simulated;
    $('open-decision').hidden = !report.anomalies.length;
    const hasArchive = report.rows.length > 0;
    text(
      'replay-description',
      simulated
        ? 'Restaurez le résultat initial pour rejouer le cas. Le journal conserve les décisions.'
        : hasArchive
          ? 'La simulation ajoute une copie d’une archive au résultat affiché.'
          : 'Élargissez les filtres du musée pour obtenir une archive à tester.',
    );
    text('compare-original', archiveCount(report.baseline.value));
    text('before', archiveCount(report.raw.value));
    text('after', archiveCount(report.estimate.value));
    $('duplicate-evidence').hidden = !duplicate;
    if (duplicate) {
      text(
        'duplicate-evidence',
        `« ${duplicate.data.title} » figure aux lignes ${duplicate.original_index + 1} et ${duplicate.index + 1}. Les cinq champs sont identiques.`,
      );
    }
    text(
      'difference',
      report.delta === 0
        ? 'Aucune variation n’est estimée avec les corrections disponibles.'
        : `Effet estimé sur le résultat observé : ${report.delta > 0 ? '+' : ''}${archiveCount(report.delta)}.`,
    );
    text(
      'caveat',
      report.unresolved
        ? 'Certaines anomalies ne peuvent pas être corrigées avec les informations disponibles. Le nombre d’archives valides reste incertain.'
        : report.anomalies.length
          ? 'Il s’agit d’un aperçu. Les corrections doivent encore être acceptées.'
          : 'Aucune correction proposée pour ces archives.',
    );
    $('difference').hidden = !report.anomalies.length;
  }

  function renderSources(report) {
    const select = $('row');
    const previous = select.value;
    const originals = new Set(
      report.anomalies
        .filter((issue) => issue.type === 'duplicate')
        .map((issue) => issue.original_index),
    );
    select.replaceChildren();
    $('sources').replaceChildren();
    report.rows.forEach((row, index) => {
      const option = element(
        'option',
        `${index + 1} · ${display(row.id)} (${display(row.title)} · ${display(row.year)})`,
      );
      option.value = index;
      select.append(option);
      const issues = report.anomalies.filter((a) => a.index === index);
      const duplicate = issues.find(
        (issue) => issue.type === 'duplicate' && Number.isInteger(issue.original_index),
      );
      const isOriginal = originals.has(index);
      tableRow(
        $('sources'),
        [
          index + 1,
          row.id,
          row.title,
          row.year,
          row.room,
          eras.get(row.era) ?? row.era,
          duplicate
            ? `Doublon de la ligne ${duplicate.original_index + 1}`
            : issues.map((issue) => issue.title).join(', ') ||
              (isOriginal ? 'Archive d’origine' : 'Aucune anomalie'),
        ],
        isOriginal || Boolean(duplicate),
      );
    });
    if (report.rows.length)
      select.value =
        previous !== '' && Number(previous) < report.rows.length
          ? previous
          : String(report.rows.length - 1);
  }

  function renderAnomalies(report) {
    const container = $('anomalies');
    container.replaceChildren();
    if (!report.anomalies.length) {
      container.append(element('p', 'Aucune anomalie détectée par les règles de contrôle.', 'empty'));
      return;
    }
    for (const anomaly of report.anomalies) {
      const card = element('article', null, 'anomaly');
      card.append(
        element('h3', anomaly.title),
        element('p', `Ligne ${anomaly.index + 1} · Gravité ${anomaly.severity}`, 'muted'),
        element('p', anomaly.explanation),
        element(
          'p',
          `Archive : ${display(anomaly.data.id)} — ${display(anomaly.data.title)} (${display(anomaly.data.year)})`,
        ),
        element(
          'p',
          anomaly.proposal
            ? `Correction proposée : ${anomaly.proposal.reason}`
            : 'Aucune correction fiable sans consulter la source.',
        ),
        element(
          'p',
          anomaly.impact == null
            ? 'Impact de la correction non calculable.'
            : `Effet de cette correction : ${archiveCount(anomaly.impact)}`,
          'warning',
        ),
      );
      if (report.decided.includes(anomaly.id)) {
        card.append(element('p', 'Décision enregistrée : à vérifier.', 'muted'));
        container.append(card);
        continue;
      }
      card.append(decisionControls(report, anomaly));
      container.append(card);
    }
  }

  function decisionControls(report, anomaly) {
    const form = element('form');
    const reason = element('textarea');
    reason.maxLength = 500;
    reason.id = 'reason-' + anomaly.id;
    reason.required = true;
    const label = element('label', 'Motif de la décision (obligatoire)');
    label.htmlFor = reason.id;
    const actions = element('div', null, 'actions');
    const choices = [['review', 'Laisser à vérifier']];
    if (anomaly.proposal) choices.unshift(['accept', 'Accepter la correction']);
    for (const [decision, title] of choices) {
      const button = element('button', title, decision === 'accept' ? 'primary' : null);
      button.type = 'submit';
      button.value = decision;
      actions.append(button);
    }
    form.append(label, reason, actions);
    reason.addEventListener('input', () => reason.setCustomValidity(''));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const motive = reason.value.trim();
      if (!motive) {
        reason.setCustomValidity('Indiquez le motif de votre décision.');
        reason.reportValidity();
        return;
      }
      const decision = event.submitter?.value;
      if (!decision) return;
      launch(
        () => api('decision', { ...version(report), id: anomaly.id, decision, reason: motive }),
        decision === 'accept'
          ? 'Correction appliquée à la copie. Décision enregistrée.'
          : 'Anomalie laissée à vérifier. Décision enregistrée.',
        'receipt',
      );
    });
    return form;
  }

  function render(report) {
    state = report;
    renderSummary(report);
    renderSources(report);
    renderAnomalies(report);
    renderReceipt();
  }

  function renderReceipt() {
    const receipt = $('receipt');
    const event = events.find(
      (entry) => entry.result_id === state?.result_id && entry.decision !== 'detected',
    );
    receipt.hidden = !event;
    receipt.replaceChildren();
    if (!event) return;
    const label = event.decision === 'accept' ? 'Correction acceptée' : 'Anomalie laissée à vérifier';
    receipt.append(
      element('h3', label),
      element('p', `${event.anomaly} · ${display(event.old?.title)}`),
      element('p', `Motif : ${event.reason}`),
    );
    if (event.counts) {
      receipt.append(
        element('p', `Compteur avant la décision : ${archiveCount(event.counts.before)}.`),
      );
      if (event.decision === 'review' && event.counts.estimated != null) {
        receipt.append(
          element(
            'p',
            `Estimation si la correction est acceptée : ${archiveCount(event.counts.estimated)}.`,
          ),
        );
      }
      receipt.append(
        element('p', `Compteur après la décision : ${archiveCount(event.counts.after)}.`, 'formula'),
      );
    }
    receipt.append(
      element(
        'p',
        `Réf. ${event.result_id} · version ${event.revision} · ${new Date(event.time).toLocaleString('fr-FR')}`,
        'muted',
      ),
    );
  }

  function journalTime(timestamp) {
    const date = new Date(timestamp);
    const time = element('time', date.toLocaleDateString('fr-FR'), 'journal-time');
    time.dateTime = timestamp;
    time.append(element('span', date.toLocaleTimeString('fr-FR')));
    return time;
  }

  function journalArchive(row) {
    const details = element('details', null, 'journal-archive');
    const title = element('summary', row?.title || row?.id || 'Données de la ligne');
    details.append(title, element('pre', JSON.stringify(row, null, 2)));
    return details;
  }

  function renderHistory() {
    const query = $('search').value.toLowerCase();
    const filter = $('filter').value;
    const body = $('history');
    body.replaceChildren();
    for (const event of events) {
      if (filter && event.decision !== filter) continue;
      if (query && !JSON.stringify(event).toLowerCase().includes(query)) continue;
      const proposed = event.new?.reason || 'Aucune correction proposée';
      tableRow(body, [
        journalTime(event.time),
        `${event.result_id} / v${event.revision}`,
        event.anomaly,
        journalArchive(event.old),
        proposed,
        decisions[event.decision],
        event.reason || '—',
        event.counts ? `${event.counts.before} / ${event.counts.after}` : '—',
      ]);
    }
    if (!body.children.length) {
      const row = element('tr');
      const cell = element('td', 'Aucun événement correspondant');
      cell.colSpan = 8;
      row.append(cell);
      body.append(row);
    }
  }

  async function history() {
    const audit = await api('audit');
    events = audit.events;
    renderReceipt();
    text(
      'integrity',
      audit.storage === 'browser'
        ? 'Journal conservé dans ce navigateur · 500 événements récents maximum'
        : audit.integrity
          ? 'Journal signé sur le serveur · intégrité vérifiée'
          : 'Attention : intégrité du journal compromise.',
    );
    renderHistory();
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
  $('search').addEventListener('input', renderHistory);
  $('filter').addEventListener('change', renderHistory);
  const embedded = new URLSearchParams(location.search).has('embedded');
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
