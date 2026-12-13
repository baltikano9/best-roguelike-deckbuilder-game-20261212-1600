// map.js — the branching route of a run: 12 columns of rooms across three acts, edges that
// never cross, and room types (battle, elite, rest, shop, event, boss) rolled per column.

const COLS = 12;

const ACTS = [
  { name: 'Act I', title: 'The Kindling Stacks', from: 0, to: 3 },
  { name: 'Act II', title: 'The Ash Archive', from: 4, to: 7 },
  { name: 'Act III', title: 'The Furnace Vault', from: 8, to: 11 },
];

const ROOM_INFO = {
  battle: { name: 'Battle', desc: 'A fight. Win cards and gold.' },
  elite: { name: 'Elite', desc: 'A dangerous foe. Richer rewards and rarer cards.' },
  rest: { name: 'Campfire', desc: 'Heal 30% of max HP, or upgrade a card.' },
  shop: { name: 'Cinder Exchange', desc: 'Spend gold on cards, a tonic or card removal.' },
  event: { name: 'Unknown', desc: 'A strange page of the ledger. Choices, risks, rewards.' },
  boss: { name: 'The Ash Auditor', desc: 'The end of the ledger. Defeat it to win the run.' },
};

function actOf(col) {
  return col <= 3 ? 0 : col <= 7 ? 1 : 2;
}

/** Screen position of a node on the 1280x720 map. */
function nodePos(node) {
  return { x: 86 + node.col * (1108 / (COLS - 1)), y: 128 + node.y * 440 };
}

function rollType(rng, col) {
  if (col === 0) return 'battle';
  if (col === COLS - 1) return 'boss';
  if (col === COLS - 2) return 'rest';
  const table = [
    ['battle', 46],
    ['event', 20],
    ['shop', col >= 2 ? 10 : 0],
    ['elite', col >= 3 ? 14 : 0],
    ['rest', col >= 3 ? 10 : 0],
  ];
  const total = table.reduce((s, [, w]) => s + w, 0);
  let r = rng.next() * total;
  for (const [t, w] of table) {
    r -= w;
    if (r < 0) return t;
  }
  return 'battle';
}

/** A fresh map: { cols: node[][], nodes: {id: node} }; node = { id, col, row, y, type, next, prev }. */
function generateMap(rng) {
  const cols = [];
  const nodes = {};
  for (let c = 0; c < COLS; c++) {
    const n = c === COLS - 1 || c === COLS - 2 ? (c === COLS - 1 ? 1 : 3) : c === 0 ? 3 : 2 + rng.int(3);
    const col = [];
    for (let r = 0; r < n; r++) {
      const y = n === 1 ? 0.5 : (r + 0.5) / n + (rng.next() - 0.5) * (0.5 / n);
      const node = { id: `${c}-${r}`, col: c, row: r, y: Math.min(0.97, Math.max(0.03, y)), type: null, next: [], prev: [] };
      col.push(node);
      nodes[node.id] = node;
    }
    cols.push(col);
  }

  // Edges: each node links to the proportional node ahead (and sometimes its lower neighbour),
  // keeping targets non-decreasing down the column so no two edges cross.
  const link = (a, b) => {
    if (!a.next.includes(b.id)) {
      a.next.push(b.id);
      b.prev.push(a.id);
    }
  };
  for (let c = 0; c < COLS - 1; c++) {
    const a = cols[c];
    const b = cols[c + 1];
    let floor = 0;
    for (let i = 0; i < a.length; i++) {
      const base = Math.max(floor, a.length === 1 ? 0 : Math.round((i * (b.length - 1)) / (a.length - 1)));
      const j = Math.min(base, b.length - 1);
      link(a[i], b[j]);
      floor = j;
      if (j + 1 < b.length && rng.next() < 0.42) {
        link(a[i], b[j + 1]);
        floor = j + 1;
      }
    }
    // Every node ahead needs a way in: borrow from the last node whose links all lie above it.
    for (let k = 0; k < b.length; k++) {
      if (b[k].prev.length > 0) continue;
      let from = a[0];
      for (const node of a) {
        const lo = Math.min(...node.next.map((id) => nodes[id].row));
        if (lo < k) from = node;
      }
      link(from, b[k]);
    }
    for (const node of a) node.next.sort((x, y) => nodes[x].row - nodes[y].row);
  }

  // Room types, rerolled to avoid back-to-back elites, rests and shops along a path.
  const special = ['elite', 'rest', 'shop'];
  for (const col of cols) {
    for (const node of col) {
      let t = rollType(rng, node.col);
      for (let tries = 0; tries < 6; tries++) {
        const clash = special.includes(t) && node.prev.some((id) => nodes[id].type === t);
        if (!clash) break;
        t = rollType(rng, node.col);
      }
      node.type = t;
    }
  }
  // Every run offers at least one shop and one elite somewhere in the middle.
  const middle = cols.slice(3, COLS - 2).flat();
  if (!middle.some((n) => n.type === 'shop')) rng.pick(cols[5]).type = 'shop';
  if (!middle.some((n) => n.type === 'elite')) rng.pick(cols[7]).type = 'elite';
  return { cols, nodes };
}
