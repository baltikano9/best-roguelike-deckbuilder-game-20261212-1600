// fx.js — feedback that lives above the screen: floating damage numbers, hit flashes, screen
// shake, the card that flies from the hand when played, turn banners and toasts. The fx layer
// is never re-rendered, so these survive the screen's innerHTML updates.

const fxPending = [];
const fxRecent = {};
let fxFrozen = false;

/** Staged screenshots keep their floating numbers on screen instead of fading them. */
function freezeFx(on) {
  fxFrozen = on;
}

/** Run a DOM effect after the next render (the screen's elements are replaced on render). */
function afterRender(fn) {
  fxPending.push(fn);
}

function flush() {
  const list = fxPending.splice(0, fxPending.length);
  for (const fn of list) {
    try {
      fn();
    } catch {
      // An effect whose element went away is simply skipped.
    }
  }
}

function stageEl() {
  return document.getElementById('stage');
}

function fxLayer() {
  return document.getElementById('fxlayer');
}

function unitEl(uid) {
  return document.querySelector(`[data-unit="${uid}"]`);
}

/** An element's box in stage pixels (the stage is scaled to fit the window). */
function stageBox(el) {
  const sr = stageEl().getBoundingClientRect();
  const s = sr.width / 1280 || 1;
  const r = el.getBoundingClientRect();
  return { x: (r.left - sr.left) / s, y: (r.top - sr.top) / s, w: r.width / s, h: r.height / s };
}

function floatAt(x, y, text, cls) {
  const d = document.createElement('div');
  d.className = `float ${cls}${fxFrozen ? ' frozen' : ''}`;
  d.textContent = text;
  d.style.left = `${x}px`;
  d.style.top = `${y}px`;
  fxLayer().appendChild(d);
  if (!fxFrozen) setTimeout(() => d.remove(), 1300);
}

/** A number or word rising from a unit; several at once fan out instead of overlapping. */
function unitFloat(uid, text, cls) {
  const el = unitEl(uid);
  if (!el) return;
  const fig = el.querySelector('.fig') ?? el;
  const box = stageBox(fig);
  const now = performance.now();
  const prev = fxRecent[uid];
  const n = prev && now - prev.t < 420 ? prev.n + 1 : 0;
  fxRecent[uid] = { t: now, n };
  const dx = n === 0 ? 0 : (n % 2 ? 1 : -1) * (16 + 6 * n);
  floatAt(box.x + box.w / 2 + dx, box.y + box.h * 0.25 - n * 24, text, cls);
}

function restartClass(el, cls, ms) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  if (ms) setTimeout(() => el.classList.remove(cls), ms);
}

function flashUnit(uid) {
  afterRender(() => {
    const el = unitEl(uid);
    if (el) restartClass(el, 'hit');
  });
}

function lungeUnit(uid) {
  afterRender(() => {
    const el = unitEl(uid);
    if (el) restartClass(el, 'lunge');
  });
}

function pulse(selector) {
  afterRender(() => {
    const el = document.querySelector(selector);
    if (el) restartClass(el, 'pulse');
  });
}

/** Shake the whole screen; strength 2 for the biggest hits. */
function shake(strength = 1) {
  const el = document.getElementById('shaker');
  if (!el) return;
  restartClass(el, strength >= 2 ? 'shake-big' : 'shake', 450);
}

/** The played card flies from the hand toward its target (or up) and burns away. */
function flyCard(cardEl, targetEl) {
  if (!cardEl) return;
  const from = stageBox(cardEl);
  const ghost = cardEl.cloneNode(true);
  ghost.classList.add('ghost');
  ghost.removeAttribute('data-action');
  ghost.style.left = `${from.x}px`;
  ghost.style.top = `${from.y}px`;
  fxLayer().appendChild(ghost);
  let dx = 0;
  let dy = -170;
  if (targetEl) {
    const to = stageBox(targetEl);
    dx = to.x + to.w / 2 - (from.x + from.w / 2);
    dy = to.y + to.h / 2 - (from.y + from.h / 2);
  }
  const anim = ghost.animate(
    [
      { transform: 'translate(0,0) scale(1.1)', opacity: 1, filter: 'brightness(1)' },
      { transform: `translate(${dx * 0.55}px,${dy * 0.55}px) scale(0.8)`, opacity: 1, filter: 'brightness(1.4)', offset: 0.55 },
      { transform: `translate(${dx}px,${dy}px) scale(0.35)`, opacity: 0, filter: 'brightness(3) sepia(1)' },
    ],
    { duration: 360, easing: 'cubic-bezier(.25,.7,.3,1)' },
  );
  anim.onfinish = () => ghost.remove();
}

function banner(text, cls = '') {
  const d = document.createElement('div');
  d.className = `banner ${cls}${fxFrozen ? ' frozen' : ''}`;
  d.innerHTML = `<span>${text}</span>`;
  fxLayer().appendChild(d);
  if (!fxFrozen) setTimeout(() => d.remove(), 1250);
}

function toast(text) {
  const d = document.createElement('div');
  d.className = 'toast';
  d.textContent = text;
  fxLayer().appendChild(d);
  setTimeout(() => d.remove(), 1500);
}

function clearFx() {
  fxLayer().innerHTML = '';
}

/** The effects as one namespace, used by the controller and the screenshot stager. */
const fx = { freezeFx, afterRender, flush, unitEl, stageBox, floatAt, unitFloat, flashUnit, lungeUnit, pulse, shake, flyCard, banner, toast, clearFx };
