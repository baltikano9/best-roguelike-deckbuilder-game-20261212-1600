// rooms.js — what non-combat rooms and victories offer: card rewards, gold, the shop's stock
// and the ledger's strange events (each a choice with a risk and a reward).

// Uses: cards.js (cardPool, RARITY_PRICE, CARDS), run.js (addCard, healRun, upgradeCard).

function rollRarity(rng, kind) {
  const rare = kind === 'elite' ? 0.2 : 0.07;
  const uncommon = kind === 'elite' ? 0.45 : 0.35;
  const r = rng.next();
  return r < rare ? 'rare' : r < rare + uncommon ? 'uncommon' : 'common';
}

/** Three different cards to choose from after a fight (temporary instances, uid < 0). */
function rollCardRewards(run, kind) {
  const ids = [];
  for (let guard = 0; ids.length < 3 && guard < 60; guard++) {
    const id = run.rng.pick(cardPool(rollRarity(run.rng, kind)));
    if (!ids.includes(id)) ids.push(id);
  }
  return ids.map((id, i) => ({ uid: -1 - i, id, up: false }));
}

function goldReward(run, kind) {
  if (kind === 'elite') return run.rng.range(30, 42);
  return run.rng.range(12, 20);
}

function makeShop(run) {
  const rarities = ['common', 'common', 'uncommon', 'uncommon', 'rare'];
  const ids = [];
  const items = [];
  for (const rarity of rarities) {
    let id = run.rng.pick(cardPool(rarity));
    for (let t = 0; t < 8 && ids.includes(id); t++) id = run.rng.pick(cardPool(rarity));
    ids.push(id);
    const base = RARITY_PRICE[rarity];
    items.push({ card: { uid: -10 - items.length, id, up: false }, price: Math.round(base * (0.9 + run.rng.next() * 0.2)), sold: false });
  }
  // One card on sale, marked down.
  const sale = run.rng.int(items.length);
  items[sale].price = Math.round(items[sale].price / 2);
  items[sale].sale = true;
  return { items, removePrice: 75 + run.removals * 25, removed: false, tonicPrice: 35, tonicSold: false };
}

function randomUpgradable(run, n) {
  const pool = run.deck.filter((c) => !c.up);
  run.rng.shuffle(pool);
  return pool.slice(0, n);
}

/**
 * Events: each choice has a label, a detail line, an optional `can(run)` requirement and
 * `run(run)` returning { text } or { text, pick: 'remove' | 'upgrade' } to open the deck picker.
 */
const EVENTS = [
  {
    id: 'smolder', title: 'The Smoldering Ledger', art: 'book',
    text: 'A ledger lies open on a lectern, its newest page curling in slow flame. The ink is still wet. Someone was writing your name.',
    choices: [
      {
        label: 'Read the burning page', detail: 'Lose 8 HP. Gain a random rare card.',
        run: (run) => {
          run.hp = Math.max(1, run.hp - 8);
          const id = run.rng.pick(cardPool('rare'));
          addCard(run, id);
          return { text: `The words sear into you. You learn ${CARDS[id].name}.` };
        },
      },
      { label: 'Close the book', detail: 'Walk on, unburned.', run: () => ({ text: 'The flame gutters out behind you.' }) },
    ],
  },
  {
    id: 'wager', title: "The Ash Broker's Wager", art: 'coin',
    text: 'A grey figure flips a coin that never seems to land. "Thirty in," it rasps, "and the ledger decides if you double it. Twice over."',
    choices: [
      {
        label: 'Bet 30 gold', detail: 'Half the time, win 75 gold.', can: (run) => run.gold >= 30,
        run: (run) => {
          run.gold -= 30;
          if (run.rng.next() < 0.5) {
            run.gold += 75;
            run.stats.gold += 75;
            return { text: 'The coin lands burning-side up. The broker pays 75 gold with a sigh of smoke.' };
          }
          return { text: 'The coin lands ash-side up. The broker pockets your gold and fades.' };
        },
      },
      { label: 'Decline', detail: 'Keep your purse closed.', run: () => ({ text: '"Prudent," it says, and is gone.' }) },
    ],
  },
  {
    id: 'cistern', title: 'A Cooling Cistern', art: 'cloud',
    text: 'Cold water pools beneath the archive, untouched by the heat above. Your reflection looks tired. It looks honest.',
    choices: [
      {
        label: 'Drink deeply', detail: 'Heal 14 HP.',
        run: (run) => ({ text: `You heal ${healRun(run, 14)} HP. The embers in your chest settle.` }),
      },
      {
        label: 'Wash a page clean', detail: 'Remove a card from your deck.', can: (run) => run.deck.length > 5,
        run: () => ({ text: 'The ink runs off the page and is carried away.', pick: 'remove' }),
      },
    ],
  },
  {
    id: 'inkwell', title: 'The Gilded Inkwell', art: 'quill',
    text: 'A golden inkwell hums with heat. Dip your cards and they will be rewritten in a finer hand, but it drinks something in return.',
    choices: [
      {
        label: 'Dip two cards', detail: 'Lose 6 max HP. Upgrade 2 random cards.', can: (run) => run.maxHp > 20,
        run: (run) => {
          run.maxHp -= 6;
          run.hp = Math.min(run.hp, run.maxHp);
          const picked = randomUpgradable(run, 2);
          for (const c of picked) upgradeCard(run, c.uid);
          const names = picked.map((c) => CARDS[c.id].name).join(' and ');
          return { text: picked.length ? `${names} gleam with golden script.` : 'Your cards are already perfect. The inkwell sulks.' };
        },
      },
      {
        label: 'Pry off the gilding', detail: 'Gain 40 gold.',
        run: (run) => {
          run.gold += 40;
          run.stats.gold += 40;
          return { text: 'The gold flakes come away warm in your hand. +40 gold.' };
        },
      },
    ],
  },
  {
    id: 'bellows', title: 'Abandoned Bellows', art: 'spirit',
    text: 'A great leather bellows wheezes by itself beside a cold forge. Pump it and something in the coals might wake. Or bite.',
    choices: [
      {
        label: 'Pump the bellows', detail: 'Lose 5 HP. Gain Kindling Spirit.',
        run: (run) => {
          run.hp = Math.max(1, run.hp - 5);
          addCard(run, 'kindling_spirit');
          return { text: 'A small spirit of flame leaps from the coals and into your deck.' };
        },
      },
      {
        label: 'Pocket the hot coal', detail: 'Gain 25 gold. Add a Spark.',
        run: (run) => {
          run.gold += 25;
          run.stats.gold += 25;
          addCard(run, 'spark');
          return { text: 'The coal sells well, and a spark of it stays with you.' };
        },
      },
    ],
  },
];

/** An event the run has not seen yet, if any are left. */
function pickEvent(run) {
  run.seenEvents = run.seenEvents ?? [];
  const fresh = EVENTS.filter((e) => !run.seenEvents.includes(e.id));
  const ev = run.rng.pick(fresh.length ? fresh : EVENTS);
  run.seenEvents.push(ev.id);
  return ev;
}
