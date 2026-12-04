'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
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

  window.DetectiveDOM = { $, number, text, archiveCount, display, element, tableRow };
})();
