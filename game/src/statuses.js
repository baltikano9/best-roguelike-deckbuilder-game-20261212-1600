// statuses.js — the status effects units carry (Burn, Weak, Vulnerable, Strength and the
// player's powers): names, short labels and the tooltip text the HUD shows.

const STATUS = {
  burn: { name: 'Burn', desc: 'Each turn it takes damage equal to its Burn (Block does not stop it), then Burn drops by 1.' },
  weak: { name: 'Weak', desc: 'Deals 25% less attack damage. Drops by 1 each turn.' },
  vuln: { name: 'Vulnerable', desc: 'Takes 50% more attack damage. Drops by 1 each turn.' },
  str: { name: 'Strength', desc: 'Adds this much damage to every attack hit.' },
  kindle: { name: 'Kindling', desc: 'Whenever you apply Burn, apply this much more.' },
  ashheart: { name: 'Phoenix Ledger', desc: 'Whenever you Exhaust a card, gain this much Block.' },
  forge: { name: 'Forge Ward', desc: 'At the end of your turn, gain this much Block.' },
  reserveE: { name: 'Reserve Energy', desc: 'Gain this much extra Energy next turn.' },
  reserveD: { name: 'Reserve Draw', desc: 'Draw this many extra cards next turn.' },
};

/** Statuses that wear off by 1 at the end of their owner's turn. */
const DECAYING = ['weak', 'vuln'];

function statusName(key) {
  return STATUS[key]?.name ?? key;
}
