// combat.js — the rules of a fight: piles, energy, playing cards, damage with Block, Strength,
// Weak and Vulnerable, Burn ticks, enemy turns and win/loss. It holds no DOM code; it reports
// what happened through the `fx` hooks (hit, block, status, ...) so render/fx can show it.

// Uses: cards.js (cardDef, cardCost, cardExhausts, cardName), enemies.js (createEnemy,
// rollIntent), statuses.js (DECAYING, statusName).

const noop = () => {};
const NO_FX = { hit: noop, block: noop, status: noop, heal: noop, died: noop, exhaust: noop, shuffle: noop, lunge: noop, sound: noop, energy: noop };

const HAND_MAX = 10;
const HAND_SIZE = 5;

function createCombat(run, enemyIds, kind, act, fx = {}) {
  const c = {
    run,
    kind,
    act,
    fx: { ...NO_FX, ...fx },
    turn: 0,
    phase: 'player',
    player: { uid: 'player', name: 'You', hp: run.hp, maxHp: run.maxHp, block: 0, st: {} },
    energy: 3,
    maxEnergy: 3,
    enemies: enemyIds.map((id, i) => createEnemy(id, `e${i}`, act, run.rng)),
    draw: run.rng.shuffle(run.deck.slice()),
    hand: [],
    discard: [],
    exhaust: [],
    log: [],
  };
  c.ops = makeOps(c);
  log(c, `The ledger opens: ${c.enemies.map((e) => e.name).join(', ')}.`);
  return c;
}

// ---------------------------------------------------------------- helpers

function mod(unit, key) {
  return unit.st[key] || 0;
}

function addSt(unit, key, n) {
  unit.st[key] = (unit.st[key] || 0) + n;
  if (unit.st[key] <= 0) delete unit.st[key];
}

function aliveEnemies(c) {
  return c.enemies.filter((e) => !e.dead);
}

function log(c, text) {
  c.log.push(text);
  if (c.log.length > 40) c.log.shift();
}

/** An attack hit's damage from src to tgt: Strength added, Weak cuts 25%, Vulnerable adds 50%. */
function attackValue(src, tgt, base) {
  let d = base + mod(src, 'str');
  if (mod(src, 'weak') > 0) d = Math.floor(d * 0.75);
  if (tgt && mod(tgt, 'vuln') > 0) d = Math.floor(d * 1.5);
  return Math.max(0, d);
}

function damage(c, src, tgt, amount, kind = 'attack') {
  if (tgt.dead || c.phase === 'lost') return 0;
  let blocked = 0;
  if (kind === 'attack') {
    blocked = Math.min(tgt.block, amount);
    tgt.block -= blocked;
  }
  const dealt = Math.min(tgt.hp, amount - blocked);
  tgt.hp -= dealt;
  if (src === c.player && tgt !== c.player) {
    c.run.stats.damage += dealt;
    if (dealt > c.run.stats.biggest) c.run.stats.biggest = dealt;
  }
  c.fx.hit(tgt, dealt, blocked, kind);
  if (tgt.boss && !tgt.enraged && tgt.hp > 0 && tgt.hp <= tgt.maxHp / 2) {
    tgt.enraged = true;
    addSt(tgt, 'str', 3);
    c.fx.status(tgt, 'str', 3);
    log(c, `${tgt.name} is ENRAGED: +3 Strength.`);
  }
  if (tgt.hp <= 0) kill(c, tgt);
  return dealt;
}

function kill(c, unit) {
  if (unit === c.player) {
    c.phase = 'lost';
    log(c, 'Your ink runs dry.');
    return;
  }
  unit.dead = true;
  unit.intent = null;
  unit.block = 0;
  c.run.stats.slain++;
  c.fx.died(unit);
  log(c, `${unit.name} is struck from the ledger.`);
  if (c.enemies.every((e) => e.dead)) c.phase = 'won';
}

function gainBlock(c, unit, n) {
  if (n <= 0 || unit.dead) return;
  unit.block += n;
  c.fx.block(unit, n);
}

function applyStatus(c, src, tgt, key, n) {
  if (tgt.dead) return;
  if (key === 'burn' && src === c.player) n += mod(c.player, 'kindle');
  if (n <= 0) return;
  addSt(tgt, key, n);
  c.fx.status(tgt, key, n);
}

function heal(c, unit, n) {
  const before = unit.hp;
  unit.hp = Math.min(unit.maxHp, unit.hp + n);
  const gained = unit.hp - before;
  if (unit === c.player) c.run.stats.healed += gained;
  c.fx.heal(unit, gained);
}

function tickBurn(c, unit) {
  const b = mod(unit, 'burn');
  if (b <= 0) return;
  damage(c, unit === c.player ? null : c.player, unit, b, 'burn');
  addSt(unit, 'burn', -1);
}

function decay(unit) {
  for (const key of DECAYING) if (mod(unit, key) > 0) addSt(unit, key, -1);
}

function drawCards(c, n) {
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= HAND_MAX) break;
    if (c.draw.length === 0) {
      if (c.discard.length === 0) break;
      c.draw = c.run.rng.shuffle(c.discard);
      c.discard = [];
      c.fx.shuffle();
      log(c, 'Discard pile shuffled into the draw pile.');
    }
    c.hand.push(c.draw.pop());
    drawn++;
  }
  return drawn;
}

function exhaustCard(c, card) {
  c.exhaust.push(card);
  c.fx.exhaust(card);
  const ash = mod(c.player, 'ashheart');
  if (ash > 0) gainBlock(c, c.player, ash);
}

/** What a card's play() may do: every effect goes through here. */
function makeOps(c) {
  const p = c.player;
  return {
    attack: (t, n, hits = 1) => {
      for (let i = 0; i < hits; i++) {
        if (!t || t.dead || c.phase === 'lost') break;
        damage(c, p, t, attackValue(p, t, n));
      }
    },
    attackAll: (n) => {
      for (const e of aliveEnemies(c)) damage(c, p, e, attackValue(p, e, n));
    },
    block: (n) => gainBlock(c, p, n),
    apply: (t, key, n) => applyStatus(c, p, t, key, n),
    applyAll: (key, n) => {
      for (const e of aliveEnemies(c)) applyStatus(c, p, e, key, n);
    },
    draw: (n) => drawCards(c, n),
    energy: (n) => {
      c.energy += n;
      c.fx.energy(n);
    },
    heal: (n) => heal(c, p, n),
    loseHp: (n) => damage(c, null, p, n, 'self'),
    power: (key, n) => {
      addSt(p, key, n);
      c.fx.status(p, key, n);
    },
    nextTurn: (energy, draw) => {
      addSt(p, 'reserveE', energy);
      addSt(p, 'reserveD', draw);
      c.fx.status(p, 'reserveE', energy);
    },
    exhaustRandom: () => {
      if (c.hand.length === 0) return 0;
      const [card] = c.hand.splice(c.run.rng.int(c.hand.length), 1);
      exhaustCard(c, card);
      log(c, `${cardName(card)} burns away.`);
      return 1;
    },
    exhaustHand: () => {
      const n = c.hand.length;
      while (c.hand.length) exhaustCard(c, c.hand.pop());
      if (n) log(c, `${n} card${n === 1 ? '' : 's'} burned away.`);
      return n;
    },
    enemies: () => aliveEnemies(c),
    burn: (t) => (t ? mod(t, 'burn') : 0),
    discardCount: () => c.discard.length,
  };
}

// ---------------------------------------------------------------- turn flow

function canPlay(c, card) {
  return c.phase === 'player' && cardCost(card) <= c.energy;
}

function needsTarget(card) {
  return cardDef(card).target === 'enemy';
}

/** Plays hand[idx] at target (an enemy unit, for targeted cards). Returns whether it was played. */
function playCard(c, idx, target) {
  const card = c.hand[idx];
  if (!card || !canPlay(c, card)) return false;
  const def = cardDef(card);
  if (def.target === 'enemy' && (!target || target.dead)) return false;
  c.energy -= cardCost(card);
  c.hand.splice(idx, 1);
  c.run.stats.played++;
  c.fx.sound(def.type);
  log(c, target ? `${cardName(card)} → ${target.name}.` : `${cardName(card)}.`);
  def.play(c.ops, target ?? null, card.up);
  if (def.type === 'power') {
    // Powers stay in effect for the rest of the fight and leave the piles.
  } else if (cardExhausts(card)) {
    exhaustCard(c, card);
  } else {
    c.discard.push(card);
  }
  return true;
}

/** Start of the player's turn: Block fades, energy refills, draw 5, enemies declare intents. */
function startPlayerTurn(c) {
  if (c.phase === 'lost' || c.phase === 'won') return;
  const p = c.player;
  c.turn++;
  c.run.stats.turns++;
  c.phase = 'player';
  p.block = 0;
  c.energy = c.maxEnergy + mod(p, 'reserveE');
  const extra = mod(p, 'reserveD');
  delete p.st.reserveE;
  delete p.st.reserveD;
  drawCards(c, HAND_SIZE + extra);
  for (const e of aliveEnemies(c)) e.intent = rollIntent(e, c.run.rng);
}

/** End of the player's turn: discard the hand, Forge Ward, the player's Burn, debuffs wear off. */
function endPlayerTurn(c) {
  if (c.phase !== 'player') return;
  const p = c.player;
  while (c.hand.length) c.discard.push(c.hand.shift());
  if (mod(p, 'forge') > 0) gainBlock(c, p, mod(p, 'forge'));
  tickBurn(c, p);
  decay(p);
  if (c.phase === 'player') c.phase = 'enemy';
}

/** One enemy's action: its Block fades, its Burn ticks, then it carries out its intent. */
function enemyAct(c, e) {
  if (e.dead || c.phase !== 'enemy') return;
  const p = c.player;
  e.block = 0;
  tickBurn(c, e);
  if (e.dead || c.phase !== 'enemy') return;
  const it = e.intent;
  if (!it) return;
  if (it.icon === 'attack') c.fx.lunge(e);
  log(c, `${e.name}: ${it.name}.`);
  for (const f of it.fx) {
    if (c.phase !== 'enemy') break;
    if (f.t === 'atk') {
      for (let h = 0; h < f.hits && c.phase === 'enemy'; h++) damage(c, e, p, attackValue(e, p, f.n + e.bonus));
    } else if (f.t === 'blk') {
      gainBlock(c, e, f.n);
    } else if (f.t === 'str') {
      addSt(e, 'str', f.n);
      c.fx.status(e, 'str', f.n);
    } else if (f.t === 'rally') {
      for (const ally of aliveEnemies(c)) {
        addSt(ally, 'str', f.n);
        c.fx.status(ally, 'str', f.n);
      }
    } else if (f.t === 'deb') {
      applyStatus(c, e, p, f.key, f.n);
    }
  }
  decay(e);
  e.history.push(it.key);
}

/** The damage an enemy's intent would deal right now (after Strength, Weak and Vulnerable). */
function intentDamage(c, e) {
  const hit = e.intent?.fx.find((f) => f.t === 'atk');
  if (!hit) return null;
  return { per: attackValue(e, c.player, hit.n + e.bonus), hits: hit.hits };
}

/** A plain-words sentence of what an enemy intends, for its tooltip. */
function describeIntent(c, e) {
  if (!e.intent) return '';
  const parts = [];
  for (const f of e.intent.fx) {
    if (f.t === 'atk') {
      const per = attackValue(e, c.player, f.n + e.bonus);
      parts.push(f.hits > 1 ? `attack for ${per} × ${f.hits}` : `attack for ${per}`);
    } else if (f.t === 'blk') parts.push(`gain ${f.n} Block`);
    else if (f.t === 'str') parts.push(`gain ${f.n} Strength`);
    else if (f.t === 'rally') parts.push(`give all foes ${f.n} Strength`);
    else if (f.t === 'deb') parts.push(`inflict ${f.n} ${statusName(f.key)}`);
  }
  return `${e.intent.name}: will ${parts.join(', then ')}.`;
}
