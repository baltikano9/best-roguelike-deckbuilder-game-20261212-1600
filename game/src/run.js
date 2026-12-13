// run.js — the state of one run: HP, gold, deck, map position, path and run statistics,
// with the small helpers that change them.

// Uses: rng.js (makeRng), map.js (generateMap, actOf), cards.js (STARTER_DECK).

const START_HP = 72;

function newRun(seed) {
  const rng = makeRng(seed);
  const run = {
    seed,
    rng,
    hp: START_HP,
    maxHp: START_HP,
    gold: 99,
    deck: [],
    nextUid: 1,
    map: generateMap(rng),
    pos: null,
    path: [],
    floor: 0,
    removals: 0,
    result: null,
    stats: { damage: 0, slain: 0, turns: 0, played: 0, biggest: 0, gold: 0, elites: 0, cardsAdded: 0, healed: 0 },
  };
  for (const id of STARTER_DECK) addCard(run, id);
  run.stats.cardsAdded = 0;
  return run;
}

function addCard(run, id, up = false) {
  const card = { uid: run.nextUid++, id, up };
  run.deck.push(card);
  run.stats.cardsAdded++;
  return card;
}

function removeCard(run, uid) {
  run.deck = run.deck.filter((c) => c.uid !== uid);
}

function upgradeCard(run, uid) {
  const card = run.deck.find((c) => c.uid === uid);
  if (card) card.up = true;
  return card;
}

function healRun(run, n) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + n);
  run.stats.healed += run.hp - before;
  return run.hp - before;
}

function nodeById(run, id) {
  return run.map.nodes[id] ?? null;
}

function currentNode(run) {
  return run.pos === null ? null : nodeById(run, run.pos);
}

/** Rooms the player may enter next: the first column at the start, else the current room's links. */
function availableNodes(run) {
  const here = currentNode(run);
  if (here === null) return run.map.cols[0];
  return here.next.map((id) => nodeById(run, id));
}

function visitNode(run, id) {
  const node = nodeById(run, id);
  run.pos = id;
  run.path.push(id);
  run.floor = node.col + 1;
  return node;
}

function runAct(run) {
  const here = currentNode(run);
  return here === null ? 0 : actOf(here.col);
}
