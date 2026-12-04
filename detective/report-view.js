'use strict';

(() => {
  const { $, number, text, archiveCount, display, element, tableRow } = window.DetectiveDOM;
  const eras = new Map([
    ['real', 'Fait documenté'],
    ['future', 'Futur imaginé'],
  ]);
  const modes = {
    demo: 'Catalogue complet de démonstration',
    snapshot: 'Instantané transmis par l’application',
    simulation: 'Simulation sur une copie',
  };

  function steps(calculation) {
    const lines = `${number.format(calculation.count)} ligne${calculation.count === 1 ? '' : 's'}`;
    return `${lines} × 1 = ${archiveCount(calculation.value)}`;
  }

  function renderSummary(report, { embedded, hosted }) {
    text('result', archiveCount(report.raw.value));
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

  function renderAnomalies(report, onDecision) {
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
      card.append(decisionControls(anomaly, onDecision));
      container.append(card);
    }
  }

  function decisionControls(anomaly, onDecision) {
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
      onDecision({ id: anomaly.id, decision, reason: motive });
    });
    return form;
  }

  function render(report, options) {
    renderSummary(report, options);
    renderSources(report);
    renderAnomalies(report, options.onDecision);
  }

  window.DetectiveReportView = { render };
})();
