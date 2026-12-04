'use strict';
(() => {
  const architecture = window.MemoriaArchitecture;
  const arcade = window.MemoriaArcade;
  const ui = window.MemoriaUI;
  const $ = (id) => document.getElementById(id);
  const root = $('museum3d');
  const canvas = $('museum-view');
  const map = $('m3-map').getContext('2d');
  const renderer = window.MemoriaMuseumRenderer.create(
    canvas,
    architecture,
    window.MemoriaData.exhibits,
  );
  const navigation = window.MemoriaMuseumNavigation.create(architecture, () => renderer.scene);
  let active = false;
  let origin;
  let raf;
  let last = 0;
  let near = null;
  let previousRoom = '';
  let projectionTime = 0;

  const canExit = () => active && !arcade.isOpen() && !ui.isModalOpen();
  const canMove = () => canExit() && $('m3-intro').hidden;
  const controls = window.MemoriaMuseumControls.bind({
    root,
    canvas,
    canExit,
    canMove,
    onExit: close,
    onInteract: interact,
    turnView: navigation.turnView,
  });

  function updateLocationAndTarget() {
    const { room, atArcade, target, throughRotunda } = navigation.inspect();
    let label = throughRotunda ? 'Rotonde des archives' : 'Galerie centrale';
    if (room) label = room.name;
    else if (atArcade) label = 'Borne d’arcade';

    const locationChanged = label !== previousRoom;
    if (locationChanged) {
      $('m3-location').textContent = label;
      $('m3-jump').value = room?.id ?? (atArcade ? 'arcade' : 'hall');
      previousRoom = label;
    }
    if (target !== near || locationChanged) setInteraction(target, room, atArcade);
  }

  function setInteraction(target, room, atArcade) {
    near = target;
    const playing = target === architecture.arcade;
    let hint = 'Choisissez une salle sur le plan ou avancez sous la voûte.';
    if (room) hint = 'Regardez une archive pour la lire.';
    else if (atArcade) hint = 'Tournez-vous vers la borne pour jouer.';
    if (playing) hint = 'Pingu · Relais polaire';
    else if (target) hint = `${target.e.year} · ${target.e.title}`;
    $('m3-read').disabled = !target;
    $('m3-action').textContent = playing ? 'Jouer' : 'Lire l’archive';
    $('m3-hint').textContent = hint;
  }

  function loop(t) {
    if (!active || arcade.isOpen()) return;
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    if (ui.reducedMotion()) projectionTime = 0;
    else if (!ui.isModalOpen()) projectionTime += dt;
    if (canMove()) {
      navigation.walk(dt, controls.pressed);
      updateLocationAndTarget();
    }
    renderer.render(navigation.pose, projectionTime);
    window.MemoriaMuseumMap.draw(map, architecture, navigation.pose);
    raf = requestAnimationFrame(loop);
  }

  function inertPage(value) {
    for (const element of document.querySelectorAll(
      'body > header, body > main, body > footer, body > .skip',
    )) {
      element.inert = value;
    }
  }

  function showIntro(visible) {
    $('m3-intro').hidden = !visible;
    canvas.inert = visible;
    for (const control of root.querySelectorAll('.m3-top, .m3-map, .m3-bottom, .m3-caption')) {
      control.inert = visible;
    }
    (visible ? $('m3-start') : canvas).focus();
  }

  function open(event) {
    if (active) return;
    origin = event.currentTarget;
    root.hidden = false;
    document.body.classList.add('m3-open');
    try {
      renderer.init();
    } catch (error) {
      renderer.reset();
      root.hidden = true;
      document.body.classList.remove('m3-open');
      alert('La visite 3D est indisponible sur cet appareil.');
      console.error(error);
      return;
    }
    $('m3-plan').open = canvas.clientWidth > 700;
    inertPage(true);
    active = true;
    last = 0;
    const fromArcadeLink = origin.dataset.destination === 'arcade';
    if (fromArcadeLink) navigation.jump('arcade', canvas.clientWidth);
    showIntro(!fromArcadeLink);
    raf = requestAnimationFrame(loop);
  }

  function close() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(raf);
    controls.release();
    arcade.close();
    root.hidden = true;
    document.body.classList.remove('m3-open');
    inertPage(false);
    origin?.focus();
  }

  function interact() {
    if (!near || !canMove()) return;
    controls.release();
    if (near === architecture.arcade) {
      cancelAnimationFrame(raf);
      arcade.open(resumeFromArcade);
    } else ui.openExhibit(near.e.id);
  }

  function resumeFromArcade() {
    if (!active) return;
    controls.release();
    last = 0;
    canvas.focus();
    raf = requestAnimationFrame(loop);
  }

  function jumpToRoom(event) {
    controls.release();
    navigation.jump(event.target.value, canvas.clientWidth);
    if (canvas.clientWidth <= 700) $('m3-plan').open = false;
    canvas.focus();
  }

  function resetRenderer(event) {
    event.preventDefault();
    close();
    renderer.reset();
    alert(
      'Contexte graphique interrompu. Vous pouvez relancer la visite ou utiliser la version classique.',
    );
  }

  function verifyGallery(event) {
    controls.release();
    const snapshot = ui.auditSnapshot({
      room: navigation.roomAt()?.id ?? 'all',
    });
    window.MemoriaDetective.open(snapshot, event.currentTarget);
  }

  function bindControls() {
    for (const button of document.querySelectorAll('[data-enter-3d]'))
      button.addEventListener('click', open);
    $('m3-exit').addEventListener('click', close);
    $('m3-cancel').addEventListener('click', close);
    $('m3-start').addEventListener('click', () => showIntro(false));
    $('m3-read').addEventListener('click', interact);
    $('m3-carnet').addEventListener('click', () => {
      controls.release();
      ui.openCarnet();
    });
    $('m3-lock').addEventListener('click', controls.lockPointer);
    $('m3-verify').addEventListener('click', verifyGallery);
    $('m3-jump').append(...architecture.rooms.map((room) => new Option(room.name, room.id)));
    $('m3-jump').append(new Option('Borne d’arcade', 'arcade'));
    $('m3-jump').addEventListener('change', jumpToRoom);
    canvas.addEventListener('webglcontextlost', resetRenderer);
  }

  bindControls();
})();
