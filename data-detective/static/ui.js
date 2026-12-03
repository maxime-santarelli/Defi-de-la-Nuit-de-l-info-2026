'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const root = $('detective');
  const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  const decisions = { detected: 'Détectée', accept: 'Acceptée', review: 'À vérifier' };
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
  function tableRow(parent, values) {
    const row = element('tr');
    for (const value of values) row.append(element('td', display(value)));
    parent.append(row);
  }

  async function api(path, body) {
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
    return `Après filtrage : ${calculation.count} ligne(s) × 1 = ${archiveCount(calculation.value)}`;
  }

  function renderSummary(report) {
    text('result', archiveCount(report.raw.value));
    text('mode', modes[report.mode] || report.mode);
    $('mode').hidden = embedded && report.mode === 'snapshot';
    text('context', report.context || '');
    text('resultid', `Réf. ${report.result_id} · version ${report.revision}`);
    text('quality', report.quality == null ? '—' : `${report.quality} %`);
    text('count', report.anomalies.length);
    text(
      'pending',
      report.unresolved
        ? `${report.unresolved} à vérifier à la source`
        : 'Aucune anomalie sans proposition',
    );
    text('baseline', archiveCount(report.baseline.value));
    text('before', archiveCount(report.raw.value));
    text('after', archiveCount(report.estimate.value));
    text('steps', steps(report.raw));
    text('estimateSteps', `Calcul proposé : ${steps(report.estimate)}`);
    text(
      'difference',
      report.delta == null
        ? 'Écart indéterminé'
        : `Écart : ${report.delta > 0 ? '+' : ''}${archiveCount(report.delta)}`,
    );
    text(
      'caveat',
      report.unresolved
        ? 'Certaines anomalies ne peuvent pas être corrigées avec les informations disponibles. Le nombre d’archives valides reste incertain.'
        : report.anomalies.length
          ? 'Il s’agit d’un aperçu. Les corrections doivent encore être acceptées.'
          : 'Aucune correction proposée pour ces archives.',
    );
    const max = Math.max(1, report.raw.value ?? 0, report.estimate.value ?? 0);
    for (const [id, value] of [
      ['barbefore', report.raw.value],
      ['barafter', report.estimate.value],
    ]) {
      $(id).value = (Math.max(0, value ?? 0) / max) * 100;
      $(id).hidden = value == null || value < 0;
      $(id).setAttribute('aria-label', id === 'barbefore' ? 'Nombre actuel' : 'Nombre proposé');
    }
  }

  function renderSources(report) {
    const select = $('row');
    const previous = select.value;
    select.replaceChildren();
    $('sources').replaceChildren();
    report.rows.forEach((row, index) => {
      const option = element(
        'option',
        `${index + 1} · ${display(row.id)} (${display(row.title)} · ${display(row.year)})`,
      );
      option.value = index;
      select.append(option);
      const issues = report.anomalies.filter((a) => a.index === index).map((a) => a.title);
      tableRow($('sources'), [
        index + 1,
        row.id,
        row.title,
        row.year,
        row.room,
        row.era,
        issues.join(', ') || 'Aucune anomalie',
      ]);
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
      const reason = element('textarea');
      reason.maxLength = 500;
      reason.id = 'reason-' + anomaly.id;
      reason.placeholder = 'Ex. Même identifiant et mêmes informations dans les deux lignes.';
      const label = element('label', 'Pourquoi cette décision ? (obligatoire)');
      label.htmlFor = reason.id;
      card.append(label, reason);
      const actions = element('div', null, 'actions');
      for (const [decision, title] of [
        ['accept', 'Accepter la correction'],
        ['review', 'Laisser à vérifier'],
      ]) {
        if (decision === 'accept' && !anomaly.proposal) continue;
        const button = element('button', title, decision === 'accept' ? 'primary' : 'secondary');
        button.addEventListener('click', () => {
          if (!reason.value.trim()) {
            text('notice', 'Indiquez le motif de votre décision avant de continuer.');
            reason.focus();
            return;
          }
          launch(
            () =>
              api('decision', { ...version(report), id: anomaly.id, decision, reason: reason.value }),
            decision === 'accept'
              ? 'Correction appliquée à la copie. Décision enregistrée.'
              : 'Anomalie laissée à vérifier. Décision enregistrée.',
          );
        });
        actions.append(button);
      }
      card.append(actions);
      container.append(card);
    }
  }

  function render(report) {
    state = report;
    renderSummary(report);
    renderSources(report);
    renderAnomalies(report);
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
        new Date(event.time).toLocaleString('fr-FR'),
        `${event.result_id} / v${event.revision}`,
        event.anomaly,
        event.old,
        proposed,
        decisions[event.decision],
        event.reason,
      ]);
    }
    if (!body.children.length)
      tableRow(body, ['Aucun événement correspondant', '', '', '', '', '', '']);
  }

  async function history() {
    const audit = await api('audit');
    events = audit.events;
    text(
      'integrity',
      audit.integrity
        ? 'Intégrité du journal vérifiée · 500 événements récents maximum'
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
        (!state?.rows.length && button.dataset.action && button.dataset.action !== 'restore');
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
  function launch(task, message) {
    run(task, message).catch(() => {});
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
  $('simulate').addEventListener('click', (event) => {
    const action = event.target.dataset.action;
    if (!action || !state) return;
    launch(
      () => api('simulate', { ...version(state), action, index: Number($('row').value) }),
      action === 'restore'
        ? 'Données d’origine restaurées.'
        : 'Simulation terminée. Le compteur a été recalculé.',
    );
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
