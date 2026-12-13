// rng.js — a small seeded random number generator (mulberry32), so a run with the same seed
// (and every ?shot= staged scene) plays out the same way every time.

/** A seeded generator: next() in [0,1), int(n) in [0,n), pick(list), shuffle(list) in place. */
function makeRng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  const rng = {
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(n) {
      return Math.floor(rng.next() * n);
    },
    range(lo, hi) {
      return lo + rng.int(hi - lo + 1);
    },
    pick(list) {
      return list[rng.int(list.length)];
    },
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
      return list;
    },
  };
  return rng;
}

/** A seed from a URL parameter, or a fresh one from the clock. */
function seedFrom(param) {
  const n = Number.parseInt(param ?? '', 10);
  if (Number.isFinite(n) && n > 0) return n >>> 0;
  return (Date.now() ^ (Math.floor(performance.now() * 1000) << 7)) >>> 0;
}
