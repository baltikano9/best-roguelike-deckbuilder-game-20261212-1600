// enemies.js — the bestiary: each foe's HP, look, moves and the small AI that picks its next
// move (its "intent", shown above its head before it acts), plus the encounter tables per act.

const atk = (n, hits = 1) => ({ t: 'atk', n, hits });
const blk = (n) => ({ t: 'blk', n });
const str = (n) => ({ t: 'str', n });
const deb = (key, n) => ({ t: 'deb', key, n });
const rally = (n) => ({ t: 'rally', n });

/** Moves in a fixed loop. */
function cycle(...keys) {
  return (e) => keys[e.history.length % keys.length];
}

/** A weighted random move that never repeats a third time in a row. */
function weighted(table) {
  return (e, rng) => {
    const h = e.history;
    const banned = h.length >= 2 && h[h.length - 1] === h[h.length - 2] ? h[h.length - 1] : null;
    const entries = Object.entries(table).filter(([k]) => k !== banned);
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let r = rng.next() * total;
    for (const [k, w] of entries) {
      r -= w;
      if (r < 0) return k;
    }
    return entries[entries.length - 1][0];
  };
}

/** A fixed first move, then another AI. */
function opening(first, then) {
  return (e, rng) => (e.history.length === 0 ? first : then(e, rng));
}

const ENEMIES = {
  // ---- Act I: The Kindling Stacks ----
  cinder_rat: {
    name: 'Cinder Rat', hp: [11, 14], look: 'rat',
    moves: { gnaw: { name: 'Gnaw', fx: [atk(6)] }, scurry: { name: 'Scurry', fx: [atk(3), blk(4)] } },
    ai: weighted({ gnaw: 3, scurry: 2 }),
  },
  ash_moth: {
    name: 'Ash Moth', hp: [13, 16], look: 'moth',
    moves: { dust: { name: 'Choking Dust', fx: [deb('weak', 2)] }, flutter: { name: 'Flutter', fx: [atk(4, 2)] } },
    ai: opening('dust', weighted({ flutter: 3, dust: 1 })),
  },
  ink_imp: {
    name: 'Ink Imp', hp: [15, 18], look: 'imp',
    moves: { jab: { name: 'Jab', fx: [atk(7)] }, smudge: { name: 'Smudge', fx: [atk(3), deb('vuln', 2)] }, grin: { name: 'Wicked Grin', fx: [str(2)] } },
    ai: weighted({ jab: 3, smudge: 2, grin: 1 }),
  },
  tallow_golem: {
    name: 'Tallow Golem', hp: [34, 38], look: 'golem',
    moves: { harden: { name: 'Harden', fx: [blk(10)] }, slam: { name: 'Slam', fx: [atk(11)] }, drip: { name: 'Hot Drip', fx: [atk(5), deb('burn', 3)] } },
    ai: cycle('harden', 'slam', 'drip', 'slam'),
  },

  // ---- Act II: The Ash Archive ----
  quill_wraith: {
    name: 'Quill Wraith', hp: [26, 30], look: 'wraith',
    moves: { stab: { name: 'Quill Flurry', fx: [atk(5, 2)] }, cloud: { name: 'Ink Cloud', fx: [deb('weak', 2), deb('vuln', 1)] } },
    ai: weighted({ stab: 3, cloud: 1 }),
  },
  soot_hound: {
    name: 'Soot Hound', hp: [30, 34], look: 'hound',
    moves: { maul: { name: 'Maul', fx: [atk(12)] }, howl: { name: 'Howl', fx: [str(2), blk(6)] } },
    ai: opening('howl', weighted({ maul: 3, howl: 1 })),
  },
  clerk_shade: {
    name: 'Clerk Shade', hp: [22, 26], look: 'shade',
    moves: { stamp: { name: 'Red Stamp', fx: [atk(7), deb('burn', 2)] }, file: { name: 'File Away', fx: [blk(9), str(1)] } },
    ai: weighted({ stamp: 2, file: 1 }),
  },

  // ---- Act III: The Furnace Vault ----
  brass_sentinel: {
    name: 'Brass Sentinel', hp: [50, 56], look: 'sentinel',
    moves: { bulwark: { name: 'Bulwark', fx: [blk(15)] }, piston: { name: 'Piston Fists', fx: [atk(9, 2)] }, charge: { name: 'Overcharge', fx: [str(3)] } },
    ai: cycle('bulwark', 'piston', 'charge', 'piston'),
  },
  ember_lich: {
    name: 'Ember Lich', hp: [42, 48], look: 'lich',
    moves: { hex: { name: 'Cinder Hex', fx: [deb('burn', 4), deb('weak', 2)] }, flare: { name: 'Flare', fx: [atk(16)] }, drain: { name: 'Ash Drain', fx: [atk(8), blk(8)] } },
    ai: opening('hex', weighted({ flare: 2, drain: 2, hex: 1 })),
  },

  // ---- elites ----
  furnace_warden: {
    name: 'Furnace Warden', hp: [74, 80], look: 'warden', elite: true,
    moves: { brand: { name: 'Brand', fx: [atk(10), deb('burn', 3)] }, stoke: { name: 'Stoke the Fire', fx: [str(3), blk(10)] }, crush: { name: 'Crush', fx: [atk(18)] } },
    ai: cycle('brand', 'stoke', 'crush'),
  },
  bound_tome: {
    name: 'Bound Tome', hp: [40, 44], look: 'tome', elite: true,
    moves: { cuts: { name: 'Page Cuts', fx: [atk(4, 3)] }, chant: { name: 'Recitation', fx: [rally(2), blk(8)] }, bind: { name: 'Bind', fx: [atk(6), deb('weak', 2)] } },
    ai: opening('cuts', weighted({ cuts: 3, chant: 2, bind: 2 })),
  },

  // ---- boss ----
  ash_auditor: {
    name: 'The Ash Auditor', hp: [190, 190], look: 'auditor', boss: true,
    moves: {
      assess: { name: 'Assessment', fx: [deb('vuln', 2), deb('weak', 2)] },
      tally: { name: 'Tally of Debts', fx: [atk(6, 4)] },
      seal: { name: 'Wax Seal', fx: [blk(24), str(2)] },
      levy: { name: 'Burning Levy', fx: [atk(10), deb('burn', 5)] },
      ruling: { name: 'Final Ruling', fx: [atk(26)] },
    },
    ai: cycle('assess', 'tally', 'seal', 'levy', 'ruling'),
  },
};

/** Encounters per act (0, 1, 2); the first two of each normal list are the gentlest. */
const ENCOUNTERS = {
  battle: [
    [['cinder_rat'], ['ash_moth', 'cinder_rat'], ['ink_imp'], ['tallow_golem'], ['cinder_rat', 'cinder_rat', 'ash_moth'], ['ash_moth', 'ink_imp']],
    [['quill_wraith', 'ash_moth'], ['soot_hound'], ['clerk_shade', 'clerk_shade'], ['soot_hound', 'cinder_rat'], ['quill_wraith', 'clerk_shade']],
    [['brass_sentinel'], ['ember_lich', 'quill_wraith'], ['brass_sentinel', 'clerk_shade'], ['ember_lich', 'soot_hound'], ['ink_imp', 'ember_lich', 'ink_imp']],
  ],
  elite: [
    [['furnace_warden'], ['bound_tome', 'ink_imp']],
    [['furnace_warden'], ['bound_tome', 'ink_imp']],
    [['furnace_warden', 'clerk_shade'], ['bound_tome', 'bound_tome']],
  ],
  boss: [[['ash_auditor']], [['ash_auditor']], [['ash_auditor']]],
};

/** The enemy ids of a fresh encounter for a room. */
function encounterFor(kind, act, col, rng) {
  const lists = ENCOUNTERS[kind][act];
  if (kind === 'battle' && col <= 1) return [...rng.pick(lists.slice(0, 2))];
  return [...rng.pick(lists)];
}

/** A live enemy unit. Elites met in Act III are tougher. */
function createEnemy(id, uid, act, rng) {
  const def = ENEMIES[id];
  const tough = def.elite && act >= 2;
  const hp = Math.round(rng.range(def.hp[0], def.hp[1]) * (tough ? 1.15 : 1));
  return {
    uid, id, name: def.name, look: def.look, boss: Boolean(def.boss), elite: Boolean(def.elite),
    hp, maxHp: hp, block: 0, st: {}, intent: null, history: [], bonus: tough ? 2 : 0,
    dead: false, enraged: false,
  };
}

/** Which icon an intent shows: attack beats debuff beats buff beats defend. */
function iconOf(move) {
  const kinds = move.fx.map((f) => f.t);
  if (kinds.includes('atk')) return 'attack';
  if (kinds.includes('deb')) return 'debuff';
  if (kinds.includes('str') || kinds.includes('rally')) return 'buff';
  return 'defend';
}

/** The enemy's next move, chosen by its AI: { key, name, fx, icon }. */
function rollIntent(e, rng) {
  const def = ENEMIES[e.id];
  const key = def.ai(e, rng);
  const move = def.moves[key];
  return { key, name: move.name, fx: move.fx, icon: iconOf(move) };
}
