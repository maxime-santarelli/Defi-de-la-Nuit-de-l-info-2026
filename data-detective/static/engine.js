'use strict';

(() => {
  const fields = ['era', 'id', 'room', 'title', 'year'];
  const rooms = new Set(['health', 'earth', 'space', 'ai', 'energy', 'society']);
  const maxRows = 200;
  const inPeriod = (year) => Number.isInteger(year) && year >= 2006 && year <= 2046;
  const calculate = (rows) => ({ value: rows.length, count: rows.length });
  const sameRecord = (first, second) => fields.every((field) => first[field] === second[field]);

  function validateRows(rows) {
    if (!Array.isArray(rows) || rows.length > maxRows)
      throw new Error('Un tableau de 200 archives maximum est attendu.');
    return rows.map((row) => {
      if (!row || typeof row !== 'object' || Array.isArray(row))
        throw new Error('Chaque archive doit être un objet.');
      for (const [field, value] of Object.entries(row)) {
        if (!fields.includes(field)) throw new Error('Champs autorisés : id, title, year, room, era.');
        if (typeof value === 'string' && Array.from(value).length > 250)
          throw new Error('Une valeur dépasse 250 caractères.');
        if (typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > 1e9))
          throw new Error('Nombre trop grand ou non fini.');
        if (value !== null && !['string', 'number', 'boolean'].includes(typeof value))
          throw new Error('Chaque champ doit contenir une valeur simple.');
      }
      return { ...row };
    });
  }

  function fieldIssue(row) {
    const missing = fields.filter((field) => row[field] == null || row[field] === '');
    if (missing.length)
      return [
        'missing',
        'Donnée manquante',
        `Champ absent : ${missing.join(', ')}. Retrouver la valeur dans le catalogue.`,
      ];
    if (
      !Number.isInteger(row.year) ||
      fields.some((field) => field !== 'year' && typeof row[field] !== 'string')
    )
      return ['type', 'Erreur de type', 'L’année doit être un entier et les autres champs du texte.'];
    if (!inPeriod(row.year))
      return ['range', 'Année hors limites', 'Le musée couvre uniquement la période 2006–2046.'];
    if (!rooms.has(row.room) || !['real', 'future'].includes(row.era))
      return [
        'inconsistent',
        'Catégorie inconnue',
        'La salle ou le type d’archive n’existe pas dans le musée.',
      ];
    if ((row.era === 'future') !== row.year > 2026)
      return [
        'inconsistent',
        'Époque incohérente',
        'L’époque de l’archive doit correspondre à son année.',
      ];
    return null;
  }

  function report(rows) {
    const groups = new Map();
    const anomalies = [];
    rows.forEach((row, index) => {
      if (typeof row.id !== 'string' || row.id === '') return;
      if (!groups.has(row.id)) groups.set(row.id, []);
      groups.get(row.id).push(index);
    });
    rows.forEach((row, index) => {
      const related = groups.get(row.id) ?? [];
      const conflict = related.some((other) => !sameRecord(rows[other], row));
      const add = (type, title, explanation, extra = {}) => {
        anomalies.push({
          id: `${index}:${type}`,
          index,
          type,
          title,
          explanation,
          severity: 'élevée',
          data: { ...row },
          proposal: null,
          impact: null,
          ...extra,
        });
      };
      if (conflict)
        add(
          'contradiction',
          'Sources contradictoires',
          'Le même identifiant désigne des lignes différentes. Vérifiez le catalogue.',
          { severity: 'critique' },
        );
      const issue = fieldIssue(row);
      if (issue) add(...issue);
      else if (!conflict && related.length && related[0] !== index)
        add(
          'duplicate',
          'Doublon exact',
          'Cette archive figure déjà dans les résultats et augmente artificiellement le compteur.',
          {
            original_index: related[0],
            proposal: {
              action: 'remove',
              new: null,
              reason: 'Retirer la ligne redondante en conservant l’archive d’origine.',
            },
            impact: -1,
          },
        );
    });
    const affected = new Set(anomalies.map((anomaly) => anomaly.index));
    const removable = new Set(
      anomalies.filter((anomaly) => anomaly.proposal).map((anomaly) => anomaly.index),
    );
    const raw = calculate(rows);
    const estimate = calculate(rows.filter((_, index) => !removable.has(index)));
    return {
      rows,
      anomalies,
      raw,
      estimate,
      delta: estimate.value - raw.value,
      unresolved: anomalies.filter((anomaly) => !anomaly.proposal).length,
      quality: rows.length ? Math.round((100 * (rows.length - affected.size)) / rows.length) : null,
    };
  }

  function simulate(rows, action, index) {
    const copy = rows.map((row) => ({ ...row }));
    if (!Number.isInteger(index) || index < 0 || index >= copy.length)
      throw new Error('Sélectionnez une ligne valide.');
    const row = copy[index];
    switch (action) {
      case 'missing':
        delete row.title;
        break;
      case 'range':
        row.year = 2099;
        break;
      case 'type':
        row.year = 'inconnue';
        break;
      case 'inconsistent':
        if (!inPeriod(row.year)) row.year = 2020;
        row.era = row.year > 2026 ? 'real' : 'future';
        break;
      case 'duplicate':
      case 'contradiction': {
        if (copy.length >= maxRows) throw new Error('Limite de 200 lignes.');
        const added = { ...row };
        if (action === 'contradiction')
          added.title =
            row.title === 'Version contradictoire' ? 'Autre version' : 'Version contradictoire';
        copy.push(added);
        break;
      }
      default:
        throw new Error('Simulation inconnue.');
    }
    return copy;
  }

  const engine = { validateRows, report, simulate };
  if (typeof module !== 'undefined') module.exports = engine;
  else globalThis.MemoriaDetectiveEngine = engine;
})();
