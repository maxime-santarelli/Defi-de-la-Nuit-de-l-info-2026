/* Fonctions métier indépendantes du DOM, réutilisables et testables. */
(function (root) {
  function normalize(text) {
    return String(text)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }
  function filterExhibits(exhibits, filters, rooms = []) {
    const q = normalize(filters.query || '');
    return exhibits
      .filter((e) => {
        const room = rooms.find((r) => r.id === e.room);
        return (
          (filters.room === 'all' || !filters.room || e.room === filters.room) &&
          (filters.era === 'all' || !filters.era || e.era === filters.era) &&
          e.year <= Number(filters.year ?? 2046) &&
          normalize(
            [e.title, e.summary, e.detail, e.impact, e.action, e.year, room?.name, room?.desc].join(
              ' ',
            ),
          ).includes(q)
        );
      })
      .sort((a, b) => a.year - b.year);
  }
  function sanitizeState(value, exhibits) {
    const valid = new Set(exhibits.map((e) => e.id));
    const v = value && typeof value === 'object' ? value : {};
    return {
      saved: [...new Set(Array.isArray(v.saved) ? v.saved.filter((id) => valid.has(id)) : [])],
      settings: {
        large: v.settings?.large === true,
        contrast: v.settings?.contrast === true,
        motion: v.settings?.motion === true,
      },
      pledge: typeof v.pledge === 'string' ? v.pledge.slice(0, 500) : '',
    };
  }
  function progress(saved, total) {
    return total ? Math.min(100, Math.round((new Set(saved).size / total) * 100)) : 0;
  }
  function score(questions, answers) {
    return questions.reduce((n, q, i) => n + (q.answer === answers[i] ? 1 : 0), 0);
  }
  root.MemoriaCore = { normalize, filterExhibits, sanitizeState, progress, score };
  if (typeof module !== 'undefined') module.exports = root.MemoriaCore;
})(typeof window !== 'undefined' ? window : globalThis);
