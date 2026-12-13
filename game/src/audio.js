// audio.js — tiny synthesized WebAudio sound effects (no audio files): blips for card plays,
// hits, block, burn, coins and the end of a run. Created lazily on the first user gesture.

let ctx = null;
let master = null;
let muted = false;
let disabled = false;

function audio() {
  if (disabled) return null;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'square', vol = 0.08, slide = 0, delay = 0 } = {}) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, { vol = 0.12, freq = 1200, delay = 0 } = {}) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

const SOUNDS = {
  attack: () => {
    noise(0.09, { vol: 0.18, freq: 2200 });
    tone(260, 0.09, { slide: -140, vol: 0.05 });
  },
  skill: () => tone(520, 0.08, { type: 'triangle', vol: 0.08, slide: 200 }),
  power: () => {
    tone(330, 0.2, { type: 'sine', vol: 0.09, slide: 330 });
    tone(495, 0.24, { type: 'sine', vol: 0.06, slide: 250, delay: 0.06 });
  },
  hit: () => {
    noise(0.12, { vol: 0.22, freq: 700 });
    tone(140, 0.12, { slide: -60, vol: 0.07 });
  },
  hurt: () => {
    noise(0.16, { vol: 0.25, freq: 400 });
    tone(110, 0.2, { type: 'sawtooth', slide: -50, vol: 0.06 });
  },
  block: () => tone(880, 0.07, { type: 'triangle', vol: 0.07, slide: -300 }),
  burn: () => noise(0.22, { vol: 0.12, freq: 3200 }),
  status: () => tone(660, 0.06, { type: 'sine', vol: 0.05, slide: 120 }),
  kill: () => {
    tone(300, 0.25, { type: 'sawtooth', slide: -240, vol: 0.06 });
    noise(0.3, { vol: 0.1, freq: 900 });
  },
  coin: () => {
    tone(988, 0.07, { type: 'square', vol: 0.05 });
    tone(1318, 0.12, { type: 'square', vol: 0.05, delay: 0.07 });
  },
  click: () => tone(600, 0.04, { type: 'triangle', vol: 0.05 }),
  deny: () => tone(150, 0.12, { type: 'square', vol: 0.05, slide: -40 }),
  turn: () => {
    tone(392, 0.1, { type: 'triangle', vol: 0.06 });
    tone(587, 0.14, { type: 'triangle', vol: 0.06, delay: 0.08 });
  },
  enemy: () => tone(196, 0.18, { type: 'triangle', vol: 0.07, slide: -40 }),
  energy: () => tone(740, 0.1, { type: 'sine', vol: 0.07, slide: 300 }),
  heal: () => {
    tone(523, 0.12, { type: 'sine', vol: 0.06 });
    tone(784, 0.16, { type: 'sine', vol: 0.06, delay: 0.08 });
  },
  shuffle: () => noise(0.18, { vol: 0.08, freq: 5000 }),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.07, delay: i * 0.12 })),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, { type: 'sawtooth', vol: 0.05, delay: i * 0.16 })),
};

function sfx(name) {
  if (muted || disabled) return;
  try {
    SOUNDS[name]?.();
  } catch {
    // Audio is decoration; never let it break the game.
  }
}

function toggleMute() {
  muted = !muted;
  return muted;
}

function isMuted() {
  return muted;
}

/** Staged screenshot scenes stay silent and never create an AudioContext. */
function disableAudio() {
  disabled = true;
}
