// main.js — boots EMBER LEDGER: scales the 1280x720 stage to the window, routes clicks
// (data-action) and keys to flow.js, and starts either the title screen or a ?shot= scene.

// Uses: state.js (app), render.js (render), audio.js (toggleMute), shots.js (stageShot),
// rng.js (seedFrom), run.js (availableNodes) and the actions of flow.js. Loaded last.

function fitStage() {
  const stage = document.getElementById('stage');
  const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
}

function onClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.action];
  if (fn) {
    e.preventDefault();
    fn(el.dataset.arg);
  }
}

function onKey(e) {
  if (e.repeat) return;
  const k = e.key;
  if (k === 'm' || k === 'M') {
    toggleMute();
    if (app.screen !== 'title') render();
    return;
  }
  if (k === 'Escape') {
    if (!closeOverlay()) cancelSelection();
    return;
  }
  if (app.ui.overlay) return;
  if ((k === 'd' || k === 'D') && app.run) {
    openDeck();
    return;
  }
  const digit = /^[0-9]$/.test(k) ? (k === '0' ? 9 : Number(k) - 1) : null;
  switch (app.screen) {
    case 'title':
      if (k === 'Enter' || k === ' ') startRun(seedFrom(new URLSearchParams(location.search).get('seed')));
      break;
    case 'map':
      if (digit !== null) {
        const node = availableNodes(app.run)[digit];
        if (node) chooseNode(node.id);
      }
      break;
    case 'combat':
      if (digit !== null) clickCard(digit);
      else if (k === 'ArrowLeft') cycleTarget(-1);
      else if (k === 'ArrowRight') cycleTarget(1);
      else if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        if (app.ui.selected !== null) confirmTarget();
      } else if (k === 'e' || k === 'E') endTurn();
      break;
    case 'reward':
      if (digit !== null && digit < 3) takeReward(digit);
      else if (k === 's' || k === 'S') skipReward();
      break;
    case 'event':
      if (digit !== null && !app.event.done) chooseEvent(digit);
      else if (k === 'Enter') continueOn();
      break;
    case 'rest':
    case 'shop':
      if (k === 'Enter') continueOn();
      break;
    case 'end':
      if (k === 'Enter') startRun();
      else if (k === 't' || k === 'T') goTitle();
      break;
    default:
      break;
  }
}

function boot() {
  fitStage();
  window.addEventListener('resize', fitStage);
  document.addEventListener('click', onClick);
  document.addEventListener('contextmenu', (e) => {
    if (app.screen === 'combat' && cancelSelection()) e.preventDefault();
  });
  window.addEventListener('keydown', onKey);

  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    stageShot(shot, seedFrom(params.get('seed') ?? '1'));
    return;
  }
  app.screen = 'title';
  render();
  window.__ready = true;
}

boot();
