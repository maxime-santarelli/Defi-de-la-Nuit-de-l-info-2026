'use strict';

(() => {
  const { rooms, exhibits, quiz } = window.MemoriaData;
  const photoCredits = window.MemoriaPhotoCredits;
  const core = window.MemoriaCore;
  const $ = (id) => document.getElementById(id);
  const storageKey = 'memoria-2026-v1';
  const roomsById = new Map(rooms.map((room) => [room.id, room]));
  const exhibitsById = new Map(exhibits.map((exhibit) => [exhibit.id, exhibit]));
  const eras = { real: 'Faits documentés', future: 'Futurs imaginés' };
  const filterFields = { query: $('search'), room: $('category'), era: $('era'), year: $('year') };
  const defaults = { query: '', room: 'all', era: 'all', year: '2046' };
  const modal = $('modal');
  const content = $('modal-content');
  const systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let storageAvailable = true;
  let tourIndex = 0;
  let quizIndex = 0;
  let answers = [];
  let modalOrigin;
  const state = readState();

  function readState() {
    try {
      return core.sanitizeState(JSON.parse(localStorage.getItem(storageKey)), exhibits);
    } catch {
      storageAvailable = false;
      return core.sanitizeState(null, exhibits);
    }
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
    return storageAvailable;
  }

  const isSaved = (id) => state.saved.includes(id);
  const reducedMotion = () => state.settings.motion || systemMotion.matches;
  const announce = (text) => {
    $('announce').textContent = text;
  };

  function applySettings() {
    const classes = document.documentElement.classList;
    classes.toggle('large-text', state.settings.large);
    classes.toggle('high-contrast', state.settings.contrast);
    classes.toggle('no-motion', state.settings.motion);
  }

  function illustration(path) {
    return `<img class="room-image" src="assets/${path}.webp" alt="" loading="lazy" decoding="async">`;
  }

  function archiveImage(exhibit) {
    return `<div class="exhibit-art" aria-hidden="true">${illustration('events/' + exhibit.id)}</div>`;
  }

  function archiveTag(exhibit) {
    const future = exhibit.era === 'future';
    return `<span class="tag ${future ? 'future' : ''}">${future ? 'Futur imaginé' : 'Fait documenté'}</span>`;
  }

  function renderRooms() {
    $('rooms').innerHTML = rooms
      .map((room) => {
        const count = exhibits.filter((exhibit) => exhibit.room === room.id).length;
        return `<button class="room" type="button" data-room="${room.id}">
        <span class="room-photo">${illustration(room.id)}</span>
        <span class="room-copy">
          <strong>${room.name}</strong>
          <span>${room.desc}</span>
          <span class="room-count">${count} archives</span>
        </span>
      </button>`;
      })
      .join('');
    filterFields.room.append(...rooms.map((room) => new Option(room.name, room.id)));
  }

  function readFilters() {
    return {
      query: filterFields.query.value.trim(),
      room: filterFields.room.value,
      era: filterFields.era.value,
      year: filterFields.year.value,
    };
  }

  function filterLabels(filters) {
    const { query, room, era, year } = filters;
    return [
      ['query', query ? '« ' + query.slice(0, 100) + ' »' : ''],
      ['room', roomsById.get(room)?.name],
      ['era', eras[era]],
      ['year', year && Number(year) < 2046 ? 'Jusqu’en ' + year : ''],
    ].filter(([, label]) => label);
  }

  function filteredArchives(filters) {
    return core.filterExhibits(exhibits, filters, rooms);
  }

  function auditSnapshot(filters = readFilters()) {
    const rows = filteredArchives(filters).map(({ id, title, year, room, era }) => ({
      id,
      title,
      year,
      room,
      era,
    }));
    const context = filterLabels(filters)
      .map(([, label]) => label)
      .join(' · ');
    return { rows, context: context || 'Catalogue complet de MÉMORIA' };
  }

  function renderFilterChips(filters) {
    const list = $('active-filters');
    const labels = filterLabels(filters);
    const buttons = labels.map(([key, label]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'filter-chip';
      button.dataset.removeFilter = key;
      button.setAttribute('aria-label', 'Retirer le filtre ' + label);
      button.textContent = label;
      const removeMark = document.createElement('span');
      removeMark.setAttribute('aria-hidden', 'true');
      removeMark.textContent = '×';
      button.append(removeMark);
      return button;
    });
    list.replaceChildren(...buttons);
    list.hidden = !labels.length;
    $('clear').disabled = !labels.length;
  }

  function archiveCard(exhibit) {
    const saved = isSaved(exhibit.id);
    return `<article class="exhibit">${archiveImage(exhibit)}
      <div class="exhibit-body">
        <div class="metadata"><time datetime="${exhibit.year}">${exhibit.year}</time>${archiveTag(exhibit)}</div>
        <h3><button class="archive-title" type="button" data-exhibit="${exhibit.id}">${exhibit.title}</button></h3>
        <p>${exhibit.summary}</p>
        ${saved ? '<span class="saved-label">Dans votre journal</span>' : ''}
      </div>
    </article>`;
  }

  function renderExhibits() {
    const filters = readFilters();
    const list = filteredArchives(filters);
    $('year-output').value = filters.year;
    $('result-count').textContent =
      `${list.length} ${list.length > 1 ? 'archives' : 'archive'} sur ${exhibits.length}`;
    renderFilterChips(filters);
    $('exhibits').innerHTML = list.length
      ? list.map(archiveCard).join('')
      : `<div class="empty">
           <h3>Aucune archive trouvée</h3>
           <p>Essayez un autre mot-clé ou élargissez la période.</p>
           <button class="outline" type="button" data-clear-filters>Effacer les filtres</button>
         </div>`;
  }

  function resetFilters() {
    for (const [key, field] of Object.entries(filterFields)) field.value = defaults[key];
  }

  function clearCatalogue() {
    resetFilters();
    renderExhibits();
    filterFields.query.focus({ preventScroll: true });
  }

  function chooseRoom(event) {
    const button = event.target.closest('[data-room]');
    if (!button) return;
    resetFilters();
    filterFields.room.value = button.dataset.room;
    renderExhibits();
    location.hash = 'chronologie';
    filterFields.room.focus({ preventScroll: true });
  }

  function removeFilter(event) {
    const key = event.target.closest('[data-remove-filter]')?.dataset.removeFilter;
    if (!key) return;
    const field = filterFields[key];
    field.value = defaults[key];
    renderExhibits();
    field.focus({ preventScroll: true });
  }

  function openArchiveFromCatalogue(event) {
    if (event.target.closest('[data-clear-filters]')) {
      clearCatalogue();
      return;
    }
    const button = event.target.closest('[data-exhibit]');
    if (button) openExhibit(button.dataset.exhibit);
  }

  function updateProgress() {
    const count = state.saved.length;
    $('start-mission').textContent = count ? 'Ouvrir mon journal' : 'Retrouver le premier souvenir';
    $('progress').value = count;
    $('progress').max = exhibits.length;
    $('progress-label').textContent = `${count} / ${exhibits.length} pages`;
    $('reset-progress').disabled = count === 0;
    let message = 'Ouvrez une archive pour débloquer votre première page.';
    if (count) message = 'Le journal garde les archives dans votre ordre de découverte.';
    if (count === exhibits.length) message = 'Votre journal est complet.';
    if (!storageAvailable) message += ' La progression est conservée pour cette session seulement.';
    $('mission-message').textContent = message;
    $('memory-grid').innerHTML = exhibits
      .map(({ id }) => `<span class="fragment${isSaved(id) ? ' saved' : ''}"></span>`)
      .join('');
  }

  function beginMission() {
    if (state.saved.length) {
      showCarnet();
      return;
    }
    const firstMemory = exhibitsById.get('webb') ?? exhibits[0];
    if (firstMemory) showExhibit(firstMemory, { mission: true });
  }

  function showDialog(html) {
    if (!modal.open) modalOrigin = document.activeElement;
    content.innerHTML = html;
    if (!modal.open) modal.showModal();
    $('close-modal').focus();
  }

  function photoLink(label, url) {
    const link = document.createElement('a');
    link.textContent = label;
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function showPhotoCredits() {
    showDialog(`
      <h2 id="modal-title">Crédits photos</h2>
      <p>Les images ont été redimensionnées et converties en WebP. Certaines vues les recadrent.</p>
      <ul class="photo-credit-list"></ul>
    `);
    const list = content.querySelector('.photo-credit-list');
    for (const { label, author, source, license, licenseUrl } of Object.values(photoCredits)) {
      const item = document.createElement('li');
      item.append(photoLink(label, source), ` · ${author} · `, photoLink(license, licenseUrl));
      list.append(item);
    }
  }

  function archiveSource(exhibit) {
    if (!exhibit.source) return '';
    return `<h3>Source historique</h3><p><a href="${exhibit.source}" target="_blank" rel="noopener noreferrer">${exhibit.sourceName}</a></p>`;
  }

  function tourNavigation() {
    const last = tourIndex === exhibits.length - 1;
    return `<button class="outline" data-tour="prev" ${tourIndex === 0 ? 'disabled' : ''}>Précédent</button>
      <button class="outline" data-tour="next">${last ? 'Terminer la visite' : 'Suivant'}</button>`;
  }

  function archiveActions(exhibit, { guided, fromJournal }) {
    return `
      <div class="actions">
        <button class="outline" type="button" value="${exhibit.id}" data-open-journal>${fromJournal ? 'Retour au journal' : 'Voir mon journal'}</button>
        ${guided ? tourNavigation() : ''}
      </div>
    `;
  }

  function unlockPage(id) {
    if (isSaved(id)) return;
    state.saved.push(id);
    const persisted = save();
    updateProgress();
    renderExhibits();
    if (modalOrigin?.dataset.exhibit)
      modalOrigin = $('exhibits').querySelector(`[data-exhibit="${modalOrigin.dataset.exhibit}"]`);
    announce(
      persisted ? 'Une page a été ajoutée au journal.' : 'Page débloquée pour cette session.',
    );
  }

  function showExhibit(exhibit, { guided = false, mission = false, fromJournal = false } = {}) {
    const actions = archiveActions(exhibit, { guided, fromJournal });
    showDialog(`
      ${guided ? `<p class="eyebrow">Visite guidée · ${tourIndex + 1} sur ${exhibits.length}</p>` : ''}
      ${mission ? '<p class="eyebrow">Le premier souvenir</p>' : ''}
      <div class="metadata">${archiveTag(exhibit)}<strong>${exhibit.year} · ${roomsById.get(exhibit.room).name}</strong></div>
      <h2 id="modal-title">${exhibit.title}</h2>
      ${archiveImage(exhibit)}
      <p class="photo-caption"></p>
      <p>${exhibit.detail}</p>
      <h3>Pourquoi cela compte</h3><p>${exhibit.impact}</p>
      <h3>Que faire dès 2026 ?</h3><p>${exhibit.action}</p>
      ${archiveSource(exhibit)}
      ${actions}
    `);
    unlockPage(exhibit.id);
    const photo = photoCredits[`event:${exhibit.id}`];
    const note = exhibit.era === 'future' ? 'Photo d’illustration · ' : 'Image documentaire · ';
    content.querySelector('.photo-caption').append(note, photoLink(photo.label, photo.source));
  }

  function openExhibit(id) {
    const exhibit = exhibitsById.get(id);
    if (exhibit) showExhibit(exhibit);
  }

  function journalIndex(selected) {
    const pages = state.saved.map((id, i) => {
      const exhibit = exhibitsById.get(id);
      return `<option value="${id}" ${id === selected ? 'selected' : ''}>${i + 1}. ${exhibit.title}</option>`;
    });
    return `
      <label class="journal-index">
        <span>Table des pages</span>
        <select data-journal-index>${pages.join('')}</select>
      </label>
    `;
  }

  function journalPage(exhibit, index) {
    return `
      <article class="journal-page" aria-labelledby="journal-page-title">
        <div class="journal-page-meta">
          <span>${roomsById.get(exhibit.room).name} · ${exhibit.year}</span>
          <span>Page ${String(index + 1).padStart(2, '0')}</span>
        </div>
        <h3 id="journal-page-title" tabindex="-1">${exhibit.title}</h3>
        ${archiveImage(exhibit)}
        <p>${exhibit.summary}</p>
        <button type="button" class="outline" data-journal-archive="${exhibit.id}">Relire l’archive</button>
      </article>
    `;
  }

  function showCarnet(id = state.saved.at(-1), focusSelector) {
    const index = state.saved.indexOf(id);
    const missing = exhibits.length - state.saved.length;
    showDialog(`
      <h2 id="modal-title">Journal de mémoire</h2>
      <p class="journal-progress">${state.saved.length} / ${exhibits.length} pages ouvertes${missing ? ` · ${missing} à découvrir` : ''}</p>
      ${
        index >= 0
          ? `
        ${journalIndex(id)}
        ${journalPage(exhibitsById.get(id), index)}
        <nav class="journal-pagination" aria-label="Tourner les pages du journal">
          <button type="button" class="outline" data-journal-turn="previous" value="${state.saved[index - 1] ?? ''}" ${index === 0 ? 'disabled' : ''}>← Précédente</button>
          <button type="button" class="outline" data-journal-turn="next" value="${state.saved[index + 1] ?? ''}" ${index === state.saved.length - 1 ? 'disabled' : ''}>Suivante →</button>
        </nav>
      `
          : '<p class="journal-empty">Journal vierge. Ouvrez votre première archive dans la galerie ou dans la chronologie.</p>'
      }
    `);
    if (focusSelector) {
      const control = content.querySelector(focusSelector + ':not(:disabled)');
      (control ?? $('journal-page-title'))?.focus();
    }
  }

  function showSettings() {
    const labels = {
      large: 'Agrandir les textes',
      contrast: 'Renforcer les contrastes',
      motion: 'Réduire les animations',
    };
    const choices = Object.entries(labels)
      .map(
        ([key, label]) =>
          `<label class="setting"><input type="checkbox" data-setting="${key}" ${state.settings[key] ? 'checked' : ''}>${label}</label>`,
      )
      .join('');
    showDialog(
      `<h2 id="modal-title">Accessibilité</h2>${choices}<p>Les préférences de mouvement du système sont également respectées.</p>`,
    );
  }

  function changeTour(direction) {
    if (direction === 'next' && tourIndex === exhibits.length - 1) {
      showDialog(
        '<h2 id="modal-title">Fin de la visite</h2><p>Vous avez parcouru toutes les archives.</p><div class="actions"><a class="primary" href="#quiz" data-finish>Passer au quiz</a></div>',
      );
      return;
    }
    tourIndex += direction === 'prev' ? -1 : 1;
    showExhibit(exhibits[tourIndex], { guided: true });
  }

  function handleDialogAction(event) {
    if (event.target.closest('[data-finish]')) {
      modalOrigin = $('quiz-title');
      modal.close();
      return;
    }
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.tour) changeTour(button.dataset.tour);
    if (button.dataset.journalTurn)
      showCarnet(button.value, `[data-journal-turn="${button.dataset.journalTurn}"]`);
    if (button.dataset.journalArchive)
      showExhibit(exhibitsById.get(button.dataset.journalArchive), { fromJournal: true });
    if (button.hasAttribute('data-open-journal')) showCarnet(button.value);
  }

  function handleDialogChange(event) {
    if (event.target.hasAttribute('data-journal-index')) {
      showCarnet(event.target.value, '[data-journal-index]');
      return;
    }
    const key = event.target.dataset.setting;
    if (!key || !Object.hasOwn(state.settings, key)) return;
    state.settings[key] = event.target.checked;
    save();
    applySettings();
  }

  function resetProgress() {
    if (!confirm('Effacer toutes les pages du journal ?')) return;
    state.saved = [];
    save();
    updateProgress();
    renderExhibits();
    $('open-carnet').focus();
    announce('Progression effacée.');
  }

  function quizResult() {
    const score = core.score(quiz, answers);
    return `<h3 tabindex="-1">Votre score · ${score} sur ${quiz.length}</h3>
      <div class="actions"><button class="primary" data-quiz="restart">Rejouer</button>
      <a class="outline" href="#chronologie">Revoir les archives</a></div>`;
  }

  function quizQuestion(question) {
    const answer = answers[quizIndex];
    const done = answer !== undefined;
    const buttons = question.options
      .map((option, index) => {
        const correct = done && index === question.answer;
        const wrong = done && index === answer && !correct;
        const label = correct ? ' — bonne réponse' : wrong ? ' — réponse incorrecte' : '';
        return `<button class="outline ${correct ? 'correct' : wrong ? 'wrong' : ''}" data-answer="${index}" ${done ? 'disabled' : ''}>
        ${option}${label}</button>`;
      })
      .join('');
    return `<p class="eyebrow">Question ${quizIndex + 1} sur ${quiz.length}</p><h3>${question.q}</h3>
      <div class="answers">${buttons}</div>
      ${
        done
          ? `<p class="feedback" role="status">${answer === question.answer ? 'Bonne réponse !' : 'Pas tout à fait.'} ${question.why}</p>
        <button class="primary" data-quiz="next">${quizIndex === quiz.length - 1 ? 'Voir le score' : 'Question suivante'}</button>`
          : ''
      }`;
  }

  function renderQuiz() {
    $('quiz-box').innerHTML =
      quizIndex >= quiz.length ? quizResult() : quizQuestion(quiz[quizIndex]);
  }

  function handleQuizAction(event) {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.answer !== undefined && answers[quizIndex] === undefined) {
      answers[quizIndex] = Number(button.dataset.answer);
      renderQuiz();
      $('quiz-box').querySelector('[data-quiz="next"]').focus();
      return;
    }
    if (button.dataset.quiz === 'next') quizIndex++;
    if (button.dataset.quiz === 'restart') {
      quizIndex = 0;
      answers = [];
    }
    renderQuiz();
    $('quiz-box').querySelector('[tabindex="-1"], button')?.focus();
  }

  function savePledge(value) {
    state.pledge = value.trim().slice(0, 500);
    $('pledge').value = state.pledge;
    const persisted = save();
    $('pledge-status').textContent = state.pledge
      ? persisted
        ? 'Idée conservée sur cet appareil.'
        : 'Idée conservée pour cette session.'
      : persisted
        ? 'Idée effacée.'
        : 'Idée effacée pour cette session.';
  }

  function bindCatalogue() {
    $('rooms').addEventListener('click', chooseRoom);
    $('archive-filters').addEventListener('submit', (event) => event.preventDefault());
    for (const field of Object.values(filterFields))
      field.addEventListener('input', renderExhibits);
    $('active-filters').addEventListener('click', removeFilter);
    $('clear').addEventListener('click', clearCatalogue);
    $('exhibits').addEventListener('click', openArchiveFromCatalogue);
  }

  function bindDialogs() {
    $('start-mission').addEventListener('click', beginMission);
    $('start-tour').addEventListener('click', () => {
      tourIndex = 0;
      showExhibit(exhibits[tourIndex], { guided: true });
    });
    $('open-carnet').addEventListener('click', () => showCarnet());
    $('settings').addEventListener('click', showSettings);
    $('photo-credits').addEventListener('click', showPhotoCredits);
    $('close-modal').addEventListener('click', () => modal.close());
    modal.addEventListener('close', () => {
      if (modalOrigin?.isConnected) modalOrigin.focus();
      modalOrigin = null;
    });
    content.addEventListener('click', handleDialogAction);
    content.addEventListener('change', handleDialogChange);
  }

  window.MemoriaUI = {
    openExhibit,
    openCarnet: () => showCarnet(),
    reducedMotion,
    auditSnapshot,
    isModalOpen: () => modal.open || $('dd-dialog').open || $('arcade-dialog').open,
  };
  $('pledge').value = state.pledge;
  renderRooms();
  renderExhibits();
  updateProgress();
  applySettings();
  renderQuiz();
  bindCatalogue();
  bindDialogs();
  $('reset-progress').addEventListener('click', resetProgress);
  $('quiz-box').addEventListener('click', handleQuizAction);
  $('save-pledge').addEventListener('click', () => savePledge($('pledge').value));
  $('delete-pledge').addEventListener('click', () => savePledge(''));
})();
