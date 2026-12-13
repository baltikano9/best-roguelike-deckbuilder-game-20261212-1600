// flow.js — the game controller: starting runs, entering rooms, the player's card plays and
// targeting, the paced enemy turn, rewards, rest, shop, events, overlays and the end of a run.
// Every player action in main.js lands in ACTIONS here.

// Uses: state.js, render.js, fx.js (fx), audio.js, run.js, combat.js, enemies.js
// (encounterFor), cards.js (cardName), map.js (actOf), statuses.js, rooms.js, rng.js.

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------- combat feedback

/** The hooks combat.js calls; each turns a rule event into numbers, flashes, shake and sound. */
function combatHooks() {
  return {
    hit(unit, dealt, blocked, kind) {
      const isPlayer = unit.uid === 'player';
      if (blocked > 0) fx.unitFloat(unit.uid, `${blocked} blocked`, 'f-blocked');
      if (dealt > 0 || blocked === 0) {
        const cls = kind === 'burn' ? 'f-burn' : isPlayer ? 'f-hurt' : dealt >= 15 ? 'f-dmg f-big' : 'f-dmg';
        fx.unitFloat(unit.uid, `${dealt > 0 ? '-' : ''}${dealt}`, cls);
      }
      if (dealt > 0) fx.flashUnit(unit.uid);
      if (dealt >= 24) fx.shake(2);
      else if (dealt >= 12 || (isPlayer && dealt >= 6)) fx.shake(1);
      sfx(kind === 'burn' ? 'burn' : isPlayer && dealt > 0 ? 'hurt' : blocked > 0 && dealt === 0 ? 'block' : 'hit');
    },
    block(unit, n) {
      fx.unitFloat(unit.uid, `+${n} Block`, 'f-block');
      sfx('block');
    },
    status(unit, key, n) {
      fx.unitFloat(unit.uid, `+${n} ${statusName(key)}`, `f-status f-${key}`);
      sfx('status');
    },
    heal(unit, n) {
      if (n > 0) fx.unitFloat(unit.uid, `+${n} HP`, 'f-heal');
      sfx('heal');
    },
    died() {
      sfx('kill');
    },
    exhaust() {
      fx.pulse('.pile-exhaust');
    },
    shuffle() {
      fx.pulse('.pile-draw');
      sfx('shuffle');
    },
    lunge(unit) {
      fx.lungeUnit(unit.uid);
    },
    sound(name) {
      sfx(name);
    },
    energy() {
      fx.pulse('.energy-orb');
      sfx('energy');
    },
  };
}

// ---------------------------------------------------------------- run and map

function startRun(seed) {
  fx.clearFx();
  resetUi();
  app.run = newRun(seed ?? seedFrom(null));
  app.combat = null;
  app.screen = 'map';
  app.busy = false;
  sfx('turn');
  render();
}

function goTitle() {
  fx.clearFx();
  resetUi();
  app.screen = 'title';
  app.combat = null;
  app.busy = false;
  render();
}

function chooseNode(id) {
  const run = app.run;
  if (app.screen !== 'map' || app.busy) return;
  if (!availableNodes(run).some((n) => n.id === id)) return;
  const node = visitNode(run, id);
  sfx('click');
  enterRoom(node);
}

function enterRoom(node) {
  const run = app.run;
  resetUi();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    beginCombat(node);
    return;
  }
  if (node.type === 'rest') {
    app.rest = { done: false, msg: '' };
    app.screen = 'rest';
  } else if (node.type === 'shop') {
    app.shop = makeShop(run);
    app.screen = 'shop';
  } else {
    app.event = { def: pickEvent(run), done: false, result: '' };
    app.screen = 'event';
  }
  render();
}

function toMap() {
  if (app.busy) return;
  resetUi();
  app.screen = 'map';
  render();
}

// ---------------------------------------------------------------- combat

function beginCombat(node, enemyIds = null) {
  const run = app.run;
  const act = actOf(node.col);
  const ids = enemyIds ?? encounterFor(node.type, act, node.col, run.rng);
  const c = createCombat(run, ids, node.type, act, combatHooks());
  app.combat = c;
  app.screen = 'combat';
  app.busy = false;
  startPlayerTurn(c);
  app.ui.deal = true;
  render();
  const label = node.type === 'boss' ? 'The Ash Auditor' : node.type === 'elite' ? 'Elite Encounter' : 'Battle';
  fx.banner(label, node.type === 'battle' ? '' : 'danger');
  sfx('turn');
  return c;
}

function firstTarget(c) {
  const alive = aliveEnemies(c);
  const keep = alive.find((e) => e.uid === app.ui.target);
  return (keep ?? alive[0])?.uid ?? null;
}

function clickCard(idx) {
  const c = app.combat;
  if (!c || app.busy || c.phase !== 'player') return;
  const card = c.hand[idx];
  if (!card) return;
  if (!canPlay(c, card)) {
    fx.toast('Not enough Energy');
    sfx('deny');
    fx.pulse('.energy-orb');
    render();
    return;
  }
  if (needsTarget(card)) {
    const alive = aliveEnemies(c);
    if (alive.length === 1) {
      doPlay(idx, alive[0]);
      return;
    }
    if (app.ui.selected === idx) {
      app.ui.selected = null;
    } else {
      app.ui.selected = idx;
      app.ui.target = firstTarget(c);
      sfx('click');
    }
    render();
    return;
  }
  doPlay(idx, null);
}

function clickEnemy(uid) {
  const c = app.combat;
  if (!c || app.busy || app.ui.selected === null) return;
  const target = c.enemies.find((e) => e.uid === uid && !e.dead);
  if (target) doPlay(app.ui.selected, target);
}

function cycleTarget(dir) {
  const c = app.combat;
  if (!c || app.ui.selected === null) return;
  const alive = aliveEnemies(c);
  if (!alive.length) return;
  const at = Math.max(0, alive.findIndex((e) => e.uid === app.ui.target));
  app.ui.target = alive[(at + dir + alive.length) % alive.length].uid;
  sfx('click');
  render();
}

function confirmTarget() {
  const c = app.combat;
  if (!c || app.ui.selected === null) return;
  const target = c.enemies.find((e) => e.uid === app.ui.target && !e.dead);
  if (target) doPlay(app.ui.selected, target);
}

function cancelSelection() {
  if (app.ui.selected === null) return false;
  app.ui.selected = null;
  render();
  return true;
}

function doPlay(idx, target) {
  const c = app.combat;
  const cardEl = document.querySelector(`[data-card-idx="${idx}"]`);
  const targetEl = target ? fx.unitEl(target.uid)?.querySelector('.fig') : null;
  const card = c.hand[idx];
  if (!playCard(c, idx, target)) return;
  fx.flyCard(cardEl, targetEl ?? null);
  app.ui.selected = null;
  if (target && target.dead) app.ui.target = null;
  if (card && card.id === 'final_entry') fx.shake(2);
  render();
  settle();
}

/** After anything that may end the fight, move on once the dust settles. */
function settle() {
  const c = app.combat;
  if (c.phase === 'won') {
    app.busy = true;
    render();
    setTimeout(() => winCombat(c), 950);
  } else if (c.phase === 'lost') {
    app.busy = true;
    render();
    setTimeout(() => endRun(false), 1100);
  }
}

async function endTurn() {
  const c = app.combat;
  if (!c || app.busy || c.phase !== 'player') return;
  app.busy = true;
  app.ui.selected = null;
  endPlayerTurn(c);
  render();
  if (c.phase !== 'enemy') {
    app.busy = false;
    settle();
    return;
  }
  fx.banner('Enemy Turn', 'enemy');
  sfx('enemy');
  await wait(650);
  for (const e of c.enemies) {
    if (app.combat !== c || c.phase !== 'enemy') break;
    if (e.dead) continue;
    enemyAct(c, e);
    render();
    await wait(e.intent && e.intent.fx.some((f) => f.t === 'atk' && f.hits > 2) ? 720 : 560);
  }
  if (app.combat !== c) return;
  if (c.phase !== 'enemy') {
    app.busy = false;
    settle();
    return;
  }
  startPlayerTurn(c);
  app.busy = false;
  app.ui.deal = true;
  render();
  fx.banner(`Your Turn · ${c.turn}`, 'player');
  sfx('turn');
}

function winCombat(c) {
  const run = app.run;
  if (app.combat !== c) return;
  run.hp = c.player.hp;
  app.busy = false;
  if (c.kind === 'elite') run.stats.elites++;
  if (c.kind === 'boss') {
    endRun(true);
    return;
  }
  const gold = goldReward(run, c.kind);
  run.gold += gold;
  run.stats.gold += gold;
  app.reward = { gold, kind: c.kind, cards: rollCardRewards(run, c.kind) };
  app.combat = null;
  resetUi();
  fx.clearFx();
  app.screen = 'reward';
  sfx('coin');
  render();
}

function endRun(won) {
  const run = app.run;
  if (app.combat) run.hp = Math.max(0, app.combat.player.hp);
  run.result = won ? 'won' : 'lost';
  app.combat = null;
  app.busy = false;
  resetUi();
  fx.clearFx();
  app.screen = 'end';
  sfx(won ? 'win' : 'lose');
  render();
}

// ---------------------------------------------------------------- rooms

function takeReward(i) {
  const r = app.reward;
  if (app.screen !== 'reward' || !r?.cards[i]) return;
  addCard(app.run, r.cards[i].id);
  fx.toast(`${cardName(r.cards[i])} added to your deck`);
  sfx('power');
  toMap();
}

function skipReward() {
  if (app.screen !== 'reward') return;
  sfx('click');
  toMap();
}

function restHeal() {
  if (app.screen !== 'rest' || app.rest.done) return;
  const run = app.run;
  const gained = healRun(run, Math.ceil(run.maxHp * 0.3));
  app.rest = { done: true, msg: `You sleep by the coals and heal ${gained} HP.` };
  sfx('heal');
  render();
}

function restUpgrade() {
  if (app.screen !== 'rest' || app.rest.done) return;
  openPicker('upgrade', 'Temper a card', 'Choose a card to upgrade', (card) => {
    app.rest = { done: true, msg: `${cardName(card)} is tempered in the coals.` };
  });
}

function buyCard(i) {
  const s = app.shop;
  const it = s?.items[i];
  if (app.screen !== 'shop' || !it || it.sold) return;
  if (app.run.gold < it.price) {
    fx.toast('Not enough gold');
    sfx('deny');
    return;
  }
  app.run.gold -= it.price;
  it.sold = true;
  addCard(app.run, it.card.id);
  fx.toast(`Bought ${cardName(it.card)}`);
  sfx('coin');
  render();
}

function buyRemoval() {
  const s = app.shop;
  if (app.screen !== 'shop' || s.removed || app.run.gold < s.removePrice) return;
  openPicker('remove', 'Strike a card', `Remove one card for ${s.removePrice} gold`, (card) => {
    app.run.gold -= s.removePrice;
    app.run.removals++;
    s.removed = true;
    fx.toast(`${cardName(card)} struck from the ledger`);
  });
}

function buyTonic() {
  const s = app.shop;
  if (app.screen !== 'shop' || s.tonicSold || app.run.gold < s.tonicPrice) return;
  app.run.gold -= s.tonicPrice;
  s.tonicSold = true;
  healRun(app.run, 15);
  sfx('heal');
  render();
}

function chooseEvent(i) {
  const ev = app.event;
  const ch = ev?.def.choices[i];
  if (app.screen !== 'event' || ev.done || !ch || (ch.can && !ch.can(app.run))) return;
  const res = ch.run(app.run);
  sfx('click');
  if (res.pick) {
    openPicker(res.pick, res.pick === 'remove' ? 'Wash a page clean' : 'Upgrade a card', 'Choose a card', () => {
      ev.done = true;
      ev.result = res.text;
    });
    return;
  }
  ev.done = true;
  ev.result = res.text;
  render();
}

function continueOn() {
  if (app.screen === 'rest' && !app.rest.done) return;
  if (app.screen === 'event' && !app.event.done) return;
  toMap();
}

// ---------------------------------------------------------------- overlays

function openPicker(mode, title, sub, onDone) {
  app.ui.overlay = { mode, title, sub, onDone };
  sfx('click');
  render();
}

function openDeck() {
  if (!app.run || app.screen === 'title' || app.screen === 'end') return;
  if (app.ui.overlay) return closeOverlay();
  app.ui.overlay = { mode: 'view', title: 'Your Deck', cards: app.run.deck };
  render();
}

function openPile(which) {
  const c = app.combat;
  if (!c) return;
  const titles = { draw: 'Draw Pile', discard: 'Discard Pile', exhaust: 'Exhausted' };
  const subs = { draw: 'shown sorted — the real order is hidden', discard: 'reshuffled into the draw pile when it runs out', exhaust: 'gone until the fight ends' };
  app.ui.overlay = { mode: 'view', title: titles[which], sub: `${c[which].length} cards · ${subs[which]}`, cards: c[which] };
  render();
}

function closeOverlay() {
  if (!app.ui.overlay) return false;
  app.ui.overlay = null;
  render();
  return true;
}

function pickCard(uid) {
  const o = app.ui.overlay;
  if (!o || (o.mode !== 'upgrade' && o.mode !== 'remove')) return;
  const card = app.run.deck.find((c) => c.uid === uid);
  if (!card) return;
  if (o.mode === 'upgrade') {
    upgradeCard(app.run, uid);
    sfx('power');
  } else {
    removeCard(app.run, uid);
    sfx('burn');
  }
  app.ui.overlay = null;
  o.onDone?.(card);
  render();
}

// ---------------------------------------------------------------- routing

const ACTIONS = {
  start: () => startRun(seedFrom(new URLSearchParams(location.search).get('seed'))),
  newrun: () => startRun(),
  title: () => goTitle(),
  node: (id) => chooseNode(id),
  card: (i) => clickCard(Number(i)),
  target: (uid) => clickEnemy(uid),
  endturn: () => endTurn(),
  deck: () => openDeck(),
  pile: (which) => openPile(which),
  close: () => closeOverlay(),
  pick: (uid) => pickCard(Number(uid)),
  reward: (i) => takeReward(Number(i)),
  skip: () => skipReward(),
  restHeal: () => restHeal(),
  restUpgrade: () => restUpgrade(),
  buy: (i) => buyCard(Number(i)),
  removeSvc: () => buyRemoval(),
  tonic: () => buyTonic(),
  choice: (i) => chooseEvent(Number(i)),
  continue: () => continueOn(),
  mute: () => {
    toggleMute();
    render();
  },
};
