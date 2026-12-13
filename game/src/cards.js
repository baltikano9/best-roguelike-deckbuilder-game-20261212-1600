// cards.js — every card in EMBER LEDGER: cost, type, rarity, rules text and its effect.
// A card in a deck is an instance { uid, id, up } (up = upgraded); its definition is CARDS[id].
// play(o, target, up) receives the combat "ops" (see combat.js makeOps) so this file never
// touches combat state directly.

const K = {
  burn: '<b class="kw kw-burn">Burn</b>',
  weak: '<b class="kw kw-weak">Weak</b>',
  vuln: '<b class="kw kw-vuln">Vulnerable</b>',
  str: '<b class="kw kw-str">Strength</b>',
  exhaust: '<b class="kw kw-exhaust">Exhaust</b>',
  block: '<b class="kw kw-block">Block</b>',
  energy: '<b class="kw kw-energy">Energy</b>',
};

/** Value for the base card, or the upgraded one: v(up, 6, 9). */
const v = (up, base, upgraded) => (up ? upgraded : base);

const CARDS = {
  // ---- starters ----
  strike: {
    name: 'Ember Strike', type: 'attack', rarity: 'starter', cost: 1, target: 'enemy', art: 'blade',
    text: (u) => `Deal ${v(u, 6, 9)} damage.`,
    play: (o, t, u) => o.attack(t, v(u, 6, 9)),
  },
  guard: {
    name: 'Ledger Guard', type: 'skill', rarity: 'starter', cost: 1, target: 'none', art: 'shield',
    text: (u) => `Gain ${v(u, 5, 8)} ${K.block}.`,
    play: (o, t, u) => o.block(v(u, 5, 8)),
  },

  // ---- commons ----
  kindle: {
    name: 'Kindle', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', art: 'flame',
    text: (u) => `Deal ${v(u, 5, 6)} damage. Apply ${v(u, 3, 4)} ${K.burn}.`,
    play: (o, t, u) => {
      o.attack(t, v(u, 5, 6));
      o.apply(t, 'burn', v(u, 3, 4));
    },
  },
  cinder_spray: {
    name: 'Cinder Spray', type: 'attack', rarity: 'common', cost: 1, target: 'all', art: 'spark',
    text: (u) => `Deal 3 damage and apply ${v(u, 2, 3)} ${K.burn} to ALL enemies.`,
    play: (o, t, u) => {
      o.attackAll(3);
      o.applyAll('burn', v(u, 2, 3));
    },
  },
  spark: {
    name: 'Spark', type: 'attack', rarity: 'common', cost: 0, target: 'enemy', art: 'spark',
    text: (u) => `Deal ${v(u, 3, 5)} damage. If the target has ${K.burn}, draw 1 card.`,
    play: (o, t, u) => {
      const burning = o.burn(t) > 0;
      o.attack(t, v(u, 3, 5));
      if (burning) o.draw(1);
    },
  },
  twin_sparks: {
    name: 'Twin Cuts', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', art: 'blade2',
    text: (u) => `Deal ${v(u, 4, 6)} damage twice.`,
    play: (o, t, u) => o.attack(t, v(u, 4, 6), 2),
  },
  ignite_blade: {
    name: 'Ignite Blade', type: 'attack', rarity: 'common', cost: 1, target: 'enemy', art: 'blade',
    text: (u) => `Deal ${v(u, 8, 11)} damage. If the target has ${K.burn}, gain 1 ${K.energy}.`,
    play: (o, t, u) => {
      const burning = o.burn(t) > 0;
      o.attack(t, v(u, 8, 11));
      if (burning) o.energy(1);
    },
  },
  tally: {
    name: 'Quick Tally', type: 'skill', rarity: 'common', cost: 1, target: 'none', art: 'book',
    text: (u) => `Draw ${v(u, 2, 3)} cards.`,
    play: (o, t, u) => o.draw(v(u, 2, 3)),
  },
  smother: {
    name: 'Smother', type: 'skill', rarity: 'common', cost: 1, target: 'enemy', art: 'cloud',
    text: (u) => `Gain ${v(u, 6, 9)} ${K.block}. Apply 2 ${K.weak}.`,
    play: (o, t, u) => {
      o.block(v(u, 6, 9));
      o.apply(t, 'weak', 2);
    },
  },
  bookkeeping: {
    name: 'Bookkeeping', type: 'skill', rarity: 'common', cost: 1, target: 'none', art: 'book',
    text: (u) => `Gain ${v(u, 4, 6)} ${K.block}, +1 for each card in your discard pile.`,
    play: (o, t, u) => o.block(v(u, 4, 6) + o.discardCount()),
  },
  ash_shield: {
    name: 'Ash Shield', type: 'skill', rarity: 'common', cost: 1, target: 'none', art: 'shield',
    text: (u) => `Gain ${v(u, 10, 13)} ${K.block}. ${K.exhaust} a random card in your hand.`,
    play: (o, t, u) => {
      o.block(v(u, 10, 13));
      o.exhaustRandom();
    },
  },

  // ---- uncommons ----
  flashpoint: {
    name: 'Flashpoint', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy', art: 'burst',
    text: (u) => `Deal 5 damage, +${v(u, 2, 3)} for each ${K.burn} on the target.`,
    play: (o, t, u) => o.attack(t, 5 + v(u, 2, 3) * o.burn(t)),
  },
  stoke: {
    name: 'Stoke', type: 'skill', rarity: 'uncommon', cost: 0, target: 'enemy', art: 'flame',
    text: (u) => `Double the target's ${K.burn}.${u ? '' : ` ${K.exhaust}.`}`,
    exhaust: (u) => !u,
    play: (o, t) => o.apply(t, 'burn', o.burn(t)),
  },
  overdraft: {
    name: 'Overdraft', type: 'skill', rarity: 'uncommon', cost: 0, target: 'none', art: 'coin',
    text: (u) => `Gain 2 ${K.energy}. Lose ${v(u, 3, 1)} HP.`,
    play: (o, t, u) => {
      o.energy(2);
      o.loseHp(v(u, 3, 1));
    },
  },
  searing_glare: {
    name: 'Searing Glare', type: 'skill', rarity: 'uncommon', cost: 1, target: 'enemy', art: 'eye',
    text: (u) => `Apply ${v(u, 2, 3)} ${K.vuln} and ${v(u, 1, 2)} ${K.weak}.`,
    play: (o, t, u) => {
      o.apply(t, 'vuln', v(u, 2, 3));
      o.apply(t, 'weak', v(u, 1, 2));
    },
  },
  wildfire: {
    name: 'Wildfire', type: 'skill', rarity: 'uncommon', cost: (u) => v(u, 1, 0), target: 'all', art: 'flame2',
    text: () => `Every enemy's ${K.burn} rises to match the highest ${K.burn} among them. ${K.exhaust}.`,
    exhaust: true,
    play: (o) => {
      const foes = o.enemies();
      const high = Math.max(0, ...foes.map((e) => o.burn(e)));
      for (const e of foes) if (o.burn(e) < high) o.apply(e, 'burn', high - o.burn(e));
    },
  },
  anvil_drop: {
    name: 'Anvil Drop', type: 'attack', rarity: 'uncommon', cost: 2, target: 'enemy', art: 'anvil',
    text: (u) => `Deal ${v(u, 15, 20)} damage.`,
    play: (o, t, u) => o.attack(t, v(u, 15, 20)),
  },
  burn_books: {
    name: 'Burn the Books', type: 'skill', rarity: 'uncommon', cost: 1, target: 'none', art: 'book2',
    text: (u) => `${K.exhaust} all other cards in your hand. Gain ${v(u, 4, 6)} ${K.block} for each.`,
    play: (o, t, u) => o.block(o.exhaustHand() * v(u, 4, 6)),
  },
  ember_reserve: {
    name: 'Ember Reserve', type: 'skill', rarity: 'uncommon', cost: 1, target: 'none', art: 'coin',
    text: (u) => `Next turn, gain 2 ${K.energy} and draw ${v(u, 1, 2)} extra card${u ? 's' : ''}.`,
    play: (o, t, u) => o.nextTurn(2, v(u, 1, 2)),
  },
  molten_barrier: {
    name: 'Molten Barrier', type: 'skill', rarity: 'uncommon', cost: 2, target: 'none', art: 'shield2',
    text: (u) => `Gain ${v(u, 12, 16)} ${K.block}. Apply 2 ${K.burn} to ALL enemies.`,
    play: (o, t, u) => {
      o.block(v(u, 12, 16));
      o.applyAll('burn', 2);
    },
  },
  cauterize: {
    name: 'Cauterize', type: 'skill', rarity: 'uncommon', cost: 1, target: 'none', art: 'heart',
    text: (u) => `Heal ${v(u, 5, 8)} HP. ${K.exhaust}.`,
    exhaust: true,
    play: (o, t, u) => o.heal(v(u, 5, 8)),
  },
  kindling_spirit: {
    name: 'Kindling Spirit', type: 'power', rarity: 'uncommon', cost: 1, target: 'none', art: 'spirit',
    text: (u) => `Whenever you apply ${K.burn}, apply ${v(u, 1, 2)} more.`,
    play: (o, t, u) => o.power('kindle', v(u, 1, 2)),
  },

  // ---- rares ----
  phoenix_ledger: {
    name: 'Phoenix Ledger', type: 'power', rarity: 'rare', cost: 1, target: 'none', art: 'phoenix',
    text: (u) => `Whenever you ${K.exhaust} a card, gain ${v(u, 3, 5)} ${K.block}.`,
    play: (o, t, u) => o.power('ashheart', v(u, 3, 5)),
  },
  forge_ward: {
    name: 'Forge Ward', type: 'power', rarity: 'rare', cost: (u) => v(u, 2, 1), target: 'none', art: 'anvil',
    text: () => `At the end of your turn, gain 5 ${K.block}.`,
    play: (o) => o.power('forge', 5),
  },
  inner_furnace: {
    name: 'Inner Furnace', type: 'power', rarity: 'rare', cost: 1, target: 'none', art: 'heart2',
    text: (u) => `Gain ${v(u, 2, 3)} ${K.str}.`,
    play: (o, t, u) => o.power('str', v(u, 2, 3)),
  },
  final_entry: {
    name: 'Final Entry', type: 'attack', rarity: 'rare', cost: 3, target: 'enemy', art: 'quill',
    text: (u) => `Deal ${v(u, 28, 38)} damage. ${K.exhaust}.`,
    exhaust: true,
    play: (o, t, u) => o.attack(t, v(u, 28, 38)),
  },
};

/** The starting deck: five strikes, four guards and one Kindle. */
const STARTER_DECK = ['strike', 'strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard', 'kindle'];

const RARITY_PRICE = { common: 48, uncommon: 72, rare: 118, starter: 30 };

function cardDef(card) {
  return CARDS[card.id];
}

function cardCost(card) {
  const c = CARDS[card.id].cost;
  return typeof c === 'function' ? c(card.up) : c;
}

function cardName(card) {
  return CARDS[card.id].name + (card.up ? '+' : '');
}

function cardText(card) {
  return CARDS[card.id].text(card.up);
}

/** Whether the card goes to the exhaust pile instead of the discard pile when played. */
function cardExhausts(card) {
  const e = CARDS[card.id].exhaust;
  return typeof e === 'function' ? e(card.up) : Boolean(e);
}

/** Card ids of one rarity, in a stable order. */
function cardPool(rarity) {
  return Object.keys(CARDS).filter((id) => CARDS[id].rarity === rarity);
}

/** Deck order for viewing: by type, then cost, then name. */
function sortCards(cards) {
  const typeOrder = { attack: 0, skill: 1, power: 2 };
  return [...cards].sort((a, b) => {
    const da = CARDS[a.id];
    const db = CARDS[b.id];
    return typeOrder[da.type] - typeOrder[db.type] || cardCost(a) - cardCost(b) || da.name.localeCompare(db.name) || a.uid - b.uid;
  });
}
