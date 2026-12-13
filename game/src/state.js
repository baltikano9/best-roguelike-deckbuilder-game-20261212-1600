// state.js — the one app object every screen reads: which screen is up, the run, the current
// fight or room, and UI-only state (selected card, target, open overlay, busy flag).

const app = {
  screen: 'title', // title | map | combat | reward | rest | shop | event | end
  run: null,
  combat: null,
  reward: null,
  rest: null,
  shop: null,
  event: null,
  shot: null, // the ?shot= scene being staged, if any
  busy: false, // true while enemies act or a transition runs
  ui: { selected: null, target: null, overlay: null, deal: false, toast: null },
};

function resetUi() {
  app.ui.selected = null;
  app.ui.target = null;
  app.ui.overlay = null;
  app.ui.deal = false;
}
