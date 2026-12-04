'use strict';

(() => {
  const { $, text, archiveCount, display, element, tableRow } = window.DetectiveDOM;
  const decisions = { detected: 'Détectée', accept: 'Acceptée', review: 'À vérifier' };

  function renderReceipt(events, resultId) {
    const receipt = $('receipt');
    const event = events.find((entry) => entry.result_id === resultId && entry.decision !== 'detected');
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

  function renderHistory(events) {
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

  function render(audit, resultId) {
    const events = audit?.events ?? [];
    renderReceipt(events, resultId);
    if (!audit) return;
    let message = 'Attention : intégrité du journal compromise.';
    if (audit.storage === 'browser') message = 'Journal conservé dans ce navigateur';
    else if (audit.integrity) message = 'Journal signé sur le serveur · intégrité vérifiée';
    text('integrity', message);
    renderHistory(events);
  }

  window.DetectiveJournalView = { render, renderReceipt, renderHistory };
})();
