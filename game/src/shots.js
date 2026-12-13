// shots.js — deterministic staged scenes for screenshots: ?shot=start (title), ?shot=play
// (mid-combat with hand, energy, intents and piles), ?shot=mid (the room map mid-run),
// ?shot=end (victory with run stats), plus ?shot=reward and ?shot=shop. Each is built from a
// seeded run (?seed=, default 1) and sets window.__ready = true once drawn.

// Uses: state.js, render.js, fx.js (fx), audio.js (disableAudio), run.js, flow.js
// (beginCombat), rooms.js (makeShop).

/** Walk the map for `steps` rooms, preferring a varied route (battle, event, elite, shop...). */
function walk(run, steps) {
  const want = ['battle', 'event', 'battle', 'elite', 'shop', 'battle', 'rest', 'battle', 'elite', 'event', 'rest', 'boss'];
  for (let i = 0; i < steps; i++) {
    const options = availableNodes(run);
    const node = options.find((n) => n.type === want[i]) ?? options[0];
    visitNode(run, node.id);
  }
}

function buildDeck(run) {
  for (const id of ['kindle', 'flashpoint', 'cinder_spray', 'kindling_spirit', 'stoke', 'ash_shield', 'ignite_blade']) addCard(run, id);
  const strike = run.deck.find((c) => c.id === 'strike');
  if (strike) upgradeCard(run, strike.uid);
}

function stagePlay(seed) {
  const run = newRun(seed);
  walk(run, 6);
  buildDeck(run);
  run.hp = 54;
  run.gold = 131;
  run.stats.damage = 412;
  app.run = run;
  const node = { ...run.map.nodes[run.pos], type: 'battle' };
  const c = beginCombat(node, ['quill_wraith', 'soot_hound', 'clerk_shade']);
  fx.clearFx();

  // A turn already under way: one card played, burns stacking, a power in effect.
  const pick = (id, up = false) => {
    const at = run.deck.find((d) => d.id === id && d.up === up) ?? run.deck.find((d) => d.id === id);
    return { ...at };
  };
  c.turn = 3;
  c.hand = [pick('kindle'), pick('flashpoint'), pick('strike', true), pick('cinder_spray'), pick('guard')];
  const handIds = new Set(c.hand.map((h) => h.uid));
  const rest = run.deck.filter((d) => !handIds.has(d.uid) && d.id !== 'kindling_spirit');
  c.discard = rest.slice(0, 6);
  c.draw = rest.slice(6);
  c.exhaust = [pick('stoke')];
  c.energy = 2;
  c.player.hp = 54;
  c.player.block = 7;
  c.player.st = { kindle: 1, weak: 1 };
  const [wraith, hound, shade] = c.enemies;
  wraith.hp = 13;
  wraith.st = { burn: 6, vuln: 2 };
  hound.hp = 27;
  hound.block = 6;
  hound.st = { burn: 3, str: 2 };
  shade.hp = 19;
  shade.st = { burn: 3 };
  wraith.intent = { key: 'stab', name: 'Quill Flurry', fx: [{ t: 'atk', n: 5, hits: 2 }], icon: 'attack' };
  hound.intent = { key: 'maul', name: 'Maul', fx: [{ t: 'atk', n: 12, hits: 1 }], icon: 'attack' };
  shade.intent = { key: 'file', name: 'File Away', fx: [{ t: 'blk', n: 9 }, { t: 'str', n: 1 }], icon: 'buff' };
  c.log = [
    'The ledger opens: Quill Wraith, Soot Hound, Clerk Shade.',
    'Kindling Spirit.',
    'Cinder Spray → all foes.',
    'Soot Hound: Howl.',
    'Stoke → Quill Wraith.',
    'Kindle → Quill Wraith.',
  ];
  app.ui.selected = 1;
  app.ui.target = 'e0';
  app.ui.deal = false;
  render();
  fx.freezeFx(true);
  fx.unitFloat('e0', '-6', 'f-dmg');
  fx.unitFloat('e0', '+4 Burn', 'f-status f-burn');
  fx.unitFloat('e2', '-3', 'f-burn');
}

function stageMid(seed) {
  const run = newRun(seed);
  walk(run, 5);
  buildDeck(run);
  run.hp = 47;
  run.gold = 164;
  app.run = run;
  app.screen = 'map';
  render();
}

function stageEnd(seed) {
  const run = newRun(seed);
  walk(run, 12);
  buildDeck(run);
  for (const id of ['phoenix_ledger', 'burn_books', 'wildfire', 'anvil_drop']) addCard(run, id);
  run.hp = 23;
  run.gold = 212;
  run.result = 'won';
  Object.assign(run.stats, { damage: 1847, slain: 24, turns: 61, played: 287, biggest: 71, gold: 318, elites: 2 });
  app.run = run;
  app.screen = 'end';
  render();
}

function stageReward(seed) {
  const run = newRun(seed);
  walk(run, 4);
  buildDeck(run);
  app.run = run;
  app.reward = { gold: 36, kind: 'elite', cards: [{ uid: -1, id: 'wildfire', up: false }, { uid: -2, id: 'phoenix_ledger', up: false }, { uid: -3, id: 'twin_sparks', up: false }] };
  app.screen = 'reward';
  render();
}

function stageShop(seed) {
  const run = newRun(seed);
  walk(run, 5);
  run.gold = 188;
  app.run = run;
  app.shop = makeShop(run);
  app.screen = 'shop';
  render();
}

function stageShot(name, seed) {
  disableAudio();
  resetUi();
  app.shot = name;
  if (name === 'play') stagePlay(seed);
  else if (name === 'mid') stageMid(seed);
  else if (name === 'end') stageEnd(seed);
  else if (name === 'reward') stageReward(seed);
  else if (name === 'shop') stageShop(seed);
  else {
    app.screen = 'title';
    render();
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    window.__ready = true;
  }));
}
