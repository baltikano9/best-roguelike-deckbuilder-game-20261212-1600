// render.js — draws every screen from the app state as DOM (title, map, combat, reward, rest,
// shop, event, end, and the deck/pile overlay). Buttons carry data-action/data-arg; main.js
// routes clicks to flow.js. Nothing here changes game state except fade-out bookkeeping.

// Uses: state.js (app), fx.js (flush), audio.js (isMuted), cards.js, statuses.js (STATUS),
// map.js (ACTS, COLS, ROOM_INFO, actOf, nodePos), run.js, combat.js (canPlay, intentDamage,
// describeIntent).

// ---------------------------------------------------------------- shared pieces

const ico = (name) => `<i class="ico ico-${name}"></i>`;

const RARITY_LABEL = { starter: 'Starter', common: 'Common', uncommon: 'Uncommon', rare: 'Rare' };

/** A card face. opts: cls, attrs, style, key (keyboard hint), preview (render as upgraded). */
function cardHtml(card, opts = {}) {
  const shown = opts.preview ? { ...card, up: true } : card;
  const d = cardDef(shown);
  const cls = ['card', `card-${d.type}`, `rar-${d.rarity}`, shown.up ? 'up' : '', opts.cls ?? ''].join(' ');
  return `<div class="${cls}" ${opts.attrs ?? ''} style="${opts.style ?? ''}">
    <div class="c-cost">${cardCost(shown)}</div>
    ${opts.key ? `<div class="c-key">${opts.key}</div>` : ''}
    <div class="c-name">${cardName(shown)}</div>
    <div class="c-art art-${d.art}"><i></i><s></s></div>
    <div class="c-type"><span class="gem"></span>${d.type} · ${RARITY_LABEL[d.rarity]}</div>
    <div class="c-text">${cardText(shown)}</div>
  </div>`;
}

function hpBar(unit) {
  const pct = Math.max(0, Math.min(100, (unit.hp / unit.maxHp) * 100));
  return `<div class="hpbar ${unit.block > 0 ? 'has-block' : ''}">
    <div class="hp-fill" style="width:${pct}%"></div>
    <div class="hp-txt">${unit.hp} / ${unit.maxHp}</div>
    ${unit.block > 0 ? `<div class="blk" title="Block: absorbs attack damage until your next turn">${ico('defend')}<b>${unit.block}</b></div>` : ''}
  </div>`;
}

function chips(unit) {
  const keys = Object.keys(unit.st).filter((k) => unit.st[k] > 0);
  if (!keys.length) return '<div class="chips"></div>';
  return `<div class="chips">${keys
    .map((k) => `<span class="chip chip-${k}" title="${STATUS[k]?.name}: ${STATUS[k]?.desc}">${ico(k)}<b>${unit.st[k]}</b><em>${STATUS[k]?.name}</em></span>`)
    .join('')}</div>`;
}

function topbar() {
  const run = app.run;
  const c = app.combat;
  const hp = c ? c.player.hp : run.hp;
  const here = currentNode(run);
  const act = ACTS[here ? actOf(here.col) : 0];
  return `<div class="topbar">
    <div class="tb-brand"><span class="tb-flame"></span>EMBER LEDGER</div>
    <div class="tb-stat tb-hp" title="Hit points">${ico('heart')}<b>${hp}</b>/${run.maxHp}</div>
    <div class="tb-stat tb-gold" title="Gold">${ico('coin')}<b>${run.gold}</b></div>
    <div class="tb-stat tb-floor">Floor <b>${run.floor}</b>/${COLS} · ${act.name}: ${act.title}</div>
    <div class="tb-right">
      <button class="tb-btn" data-action="deck" title="View your deck (D)">Deck <b>${run.deck.length}</b></button>
      <button class="tb-btn" data-action="mute" title="Toggle sound (M)">${isMuted() ? 'Sound: off' : 'Sound: on'}</button>
    </div>
  </div>`;
}

// ---------------------------------------------------------------- title

function viewTitle() {
  const embers = Array.from({ length: 34 }, (_, i) => {
    const x = (i * 37.7) % 100;
    const d = 5 + ((i * 13) % 7);
    const delay = -((i * 1.37) % d);
    const s = 3 + (i % 4) * 2;
    return `<span style="left:${x}%;--d:${d}s;--delay:${delay}s;--s:${s}px;--drift:${((i % 5) - 2) * 30}px"></span>`;
  }).join('');
  const fan = [
    { uid: -1, id: 'kindle', up: false },
    { uid: -2, id: 'flashpoint', up: false },
    { uid: -3, id: 'phoenix_ledger', up: false },
  ]
    .map((card, i) => cardHtml(card, { cls: `title-card t${i}` }))
    .join('');
  return `<div class="title-wrap">
    <div class="embers">${embers}</div>
    <div class="title-glow"></div>
    <div class="title-left">
      <div class="logo-kicker">a roguelike deckbuilder</div>
      <h1 class="logo"><span class="l1">EMBER</span><span class="l2">LEDGER</span></h1>
      <p class="tag">Climb three acts of a burning archive. Build a deck from fire, ink and debt, read your foes' intents, and settle the account with the Ash Auditor.</p>
      <div class="title-buttons">
        <button class="btn btn-big" data-action="start">Begin a Run <small>Enter</small></button>
      </div>
      <ul class="how">
        <li>${ico('energy')}<span><b>3 Energy</b> a turn. Click a card to play it; targeted cards ask you to click an enemy.</span></li>
        <li>${ico('attack')}<span>Icons above each foe show its <b>intent</b>: attack, defend, buff or debuff.</span></li>
        <li>${ico('burn')}<span>Stack <b>Burn</b> and cash it in with Flashpoint, Stoke and Wildfire.</span></li>
        <li>${ico('boss')}<span>Pick a route of rooms through 12 floors. The boss waits at the end.</span></li>
      </ul>
      <div class="keys">Keys: <b>1–9</b> play card · <b>←/→</b> choose target · <b>Enter</b> confirm · <b>E</b> end turn · <b>D</b> deck · <b>Esc</b> cancel · <b>M</b> sound</div>
    </div>
    <div class="title-fan">${fan}</div>
  </div>`;
}

// ---------------------------------------------------------------- map

function viewMap() {
  const run = app.run;
  const here = currentNode(run);
  const avail = new Set(availableNodes(run).map((n) => n.id));
  const visited = new Set(run.path);
  const walked = new Set();
  for (let i = 1; i < run.path.length; i++) walked.add(`${run.path[i - 1]}>${run.path[i]}`);

  const bands = ACTS.map((a, i) => {
    const x0 = nodePos({ col: a.from, y: 0 }).x - 46;
    const x1 = nodePos({ col: a.to, y: 0 }).x + 46;
    return `<div class="act-band act-${i}" style="left:${x0}px;width:${x1 - x0}px"><span class="act-name">${a.name}</span><span class="act-title">${a.title}</span></div>`;
  }).join('');

  let lines = '';
  for (const col of run.map.cols) {
    for (const a of col) {
      const pa = nodePos(a);
      for (const id of a.next) {
        const b = nodeById(run, id);
        const pb = nodePos(b);
        const cls = walked.has(`${a.id}>${b.id}`) ? 'walked' : here && here.id === a.id && avail.has(b.id) ? 'open' : '';
        lines += `<line class="edge ${cls}" x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}"/>`;
      }
    }
  }

  const nodes = Object.values(run.map.nodes)
    .map((n) => {
      const p = nodePos(n);
      const state = here && here.id === n.id ? 'current' : visited.has(n.id) ? 'visited' : avail.has(n.id) ? 'available' : here && n.col <= here.col ? 'past' : 'future';
      const info = ROOM_INFO[n.type];
      const action = avail.has(n.id) ? `data-action="node" data-arg="${n.id}"` : '';
      return `<button class="node node-${n.type} ${state}" style="left:${p.x}px;top:${p.y}px" ${action} title="${info.name}: ${info.desc}">${ico(n.type)}</button>`;
    })
    .join('');

  const legend = ['battle', 'elite', 'event', 'shop', 'rest', 'boss']
    .map((t) => `<span class="lg lg-${t}"><span class="node node-${t} mini">${ico(t)}</span>${ROOM_INFO[t].name}</span>`)
    .join('');

  const hint = here === null ? 'Choose where your run begins' : 'Choose your next room';
  return `${topbar()}
  <div class="map-wrap">
    ${bands}
    <svg class="map-svg" width="1280" height="720" viewBox="0 0 1280 720">${lines}</svg>
    ${nodes}
    <div class="map-hint"><span>${hint}</span> — glowing rooms are reachable. Elites and the unknown pay better, but cost blood.</div>
    <div class="legend">${legend}</div>
  </div>`;
}

// ---------------------------------------------------------------- combat

function heroFig() {
  return `<div class="fig hero-fig">
    <i class="h-glow"></i><i class="h-staff"></i><i class="h-cloak"></i><i class="h-trim"></i><i class="h-hood"></i>
    <i class="h-face"></i><i class="h-eye l"></i><i class="h-eye r"></i><i class="h-book"></i><i class="h-lantern"></i>
  </div>`;
}

function foeFig(e, i) {
  return `<div class="fig foe-fig look-${e.look}" style="--bob-delay:${-i * 0.7}s">
    <i class="p1"></i><i class="p2"></i><i class="p3"></i><i class="p4"></i><i class="eye l"></i><i class="eye r"></i>
  </div>`;
}

function intentHtml(c, e) {
  if (e.dead || !e.intent) return '<div class="intent none"></div>';
  const it = e.intent;
  const dmg = intentDamage(c, e);
  let value = '';
  if (dmg) value = dmg.hits > 1 ? `${dmg.per}<small>×${dmg.hits}</small>` : `${dmg.per}`;
  else {
    const first = it.fx[0];
    if (first.t === 'blk' || first.t === 'str' || first.t === 'rally') value = `${first.n}`;
  }
  const extras = [];
  if (dmg && it.fx.some((f) => f.t === 'blk')) extras.push(ico('defend'));
  if (dmg && it.fx.some((f) => f.t === 'deb')) extras.push(ico('debuff'));
  if (!dmg && it.icon === 'buff' && it.fx.some((f) => f.t === 'blk')) extras.push(ico('defend'));
  return `<div class="intent i-${it.icon}" title="${describeIntent(c, e)}">
    <span class="i-main">${ico(it.icon)}${value ? `<b>${value}</b>` : ''}${extras.join('')}</span>
    <span class="i-name">${it.name}</span>
  </div>`;
}

function foeHtml(c, e, i, targeting) {
  // A slain foe fades out once; re-renders resume the fade where it was via a negative delay.
  let fade = '';
  let fadeStyle = '';
  if (e.dead) {
    const now = performance.now();
    if (!e.deadAt) e.deadAt = now;
    const elapsed = now - e.deadAt;
    fade = elapsed < 800 ? 'dying' : 'gone';
    if (fade === 'dying') fadeStyle = `style="animation-delay:-${Math.round(elapsed)}ms"`;
  }
  const isTarget = targeting && !e.dead && app.ui.target === e.uid;
  const cls = ['unit', 'foe', e.boss ? 'boss' : '', e.elite ? 'elite' : '', fade, targeting && !e.dead ? 'targetable' : '', isTarget ? 'targeted' : ''].join(' ');
  return `<div class="${cls}" ${fadeStyle} data-unit="${e.uid}" ${e.dead ? '' : `data-action="target" data-arg="${e.uid}"`}>
    ${intentHtml(c, e)}
    ${foeFig(e, i)}
    <div class="reticle"><i></i><i></i><i></i><i></i></div>
    <div class="unit-name">${e.elite ? '<span class="tag-elite">Elite</span>' : ''}${e.boss ? '<span class="tag-boss">Boss</span>' : ''}${e.name}</div>
    ${hpBar(e)}
    ${chips(e)}
  </div>`;
}

function handHtml(c) {
  const n = c.hand.length;
  const mid = (n - 1) / 2;
  const spacing = n <= 1 ? 0 : Math.min(116, 640 / (n - 1));
  const tilt = n > 6 ? 2.6 : 4.2;
  const sag = n > 6 ? 2.2 : 5;
  const deal = app.ui.deal;
  app.ui.deal = false;
  return c.hand
    .map((card, i) => {
      const off = i - mid;
      const playable = canPlay(c, card) && !app.busy;
      const cls = [playable ? 'playable' : 'unplayable', app.ui.selected === i ? 'selected' : '', deal ? 'deal' : ''].join(' ');
      const style = `--dx:${(off * spacing).toFixed(1)}px;--dy:${(off * off * sag).toFixed(1)}px;--rot:${(off * tilt).toFixed(2)}deg;--i:${i};z-index:${10 + i}`;
      return cardHtml(card, { cls, key: i < 9 ? String(i + 1) : i === 9 ? '0' : '', attrs: `data-action="card" data-arg="${i}" data-card-idx="${i}"`, style });
    })
    .join('');
}

function energyHtml(c) {
  const pips = Array.from({ length: Math.max(c.maxEnergy, c.energy) }, (_, i) => `<span class="pip ${i < c.energy ? 'on' : ''}"></span>`).join('');
  return `<div class="energy ${c.energy === 0 ? 'empty' : ''}" title="Energy: spend it to play cards. Refills to ${c.maxEnergy} each turn.">
    <div class="energy-orb"><b>${c.energy}</b><span>/${c.maxEnergy}</span></div>
    <div class="pips">${pips}</div>
    <div class="energy-label">Energy</div>
  </div>`;
}

function pileHtml(which, label, count, title) {
  return `<button class="pile pile-${which}" data-action="pile" data-arg="${which}" title="${title}">
    <span class="pile-stack"><i></i><i></i><i></i></span>
    <span class="pile-count">${count}</span>
    <span class="pile-label">${label}</span>
  </button>`;
}

function viewCombat() {
  const c = app.combat;
  const p = c.player;
  const selCard = app.ui.selected !== null ? c.hand[app.ui.selected] : null;
  const targeting = Boolean(selCard && cardDef(selCard).target === 'enemy');
  const anyPlayable = c.hand.some((card) => canPlay(c, card));
  const playerTurn = c.phase === 'player' && !app.busy;
  const logLines = c.log
    .slice(-4)
    .map((l, i, arr) => `<li style="opacity:${(0.35 + (0.65 * (i + 1)) / arr.length).toFixed(2)}">${l}</li>`)
    .join('');
  const kindLabel = c.kind === 'boss' ? 'Boss' : c.kind === 'elite' ? 'Elite fight' : 'Battle';
  let hint = '';
  if (targeting) hint = `Choose a target for <b>${cardName(selCard)}</b> — click an enemy, or ←/→ then Enter. Esc cancels.`;
  else if (playerTurn && !anyPlayable) hint = 'No playable cards left — end your turn.';
  else if (playerTurn) hint = 'Your turn — play cards, then End Turn.';
  else hint = 'Enemies are acting…';

  return `${topbar()}
  <div class="battlefield ${targeting ? 'targeting' : ''}">
    <div class="ledger-log"><div class="ll-head">${ico('book')} Ledger · ${kindLabel} · Turn ${c.turn}</div><ul>${logLines}</ul></div>
    <div class="floor-glow"></div>
    <div class="unit hero" data-unit="player">
      ${heroFig()}
      <div class="unit-name">The Ledgerkeeper</div>
      ${hpBar(p)}
      ${chips(p)}
    </div>
    <div class="foes n${c.enemies.length}">${c.enemies.map((e, i) => foeHtml(c, e, i, targeting)).join('')}</div>
  </div>
  <div class="hud">
    ${energyHtml(c)}
    ${pileHtml('draw', 'Draw', c.draw.length, 'Draw pile: cards you will draw (shown sorted, not in order)')}
    <div class="turn-hint">${hint}</div>
    <div class="hand n${c.hand.length}">${handHtml(c)}</div>
    ${pileHtml('discard', 'Discard', c.discard.length, 'Discard pile: shuffled back in when the draw pile runs out')}
    ${pileHtml('exhaust', 'Exhaust', c.exhaust.length, 'Exhausted cards: gone for the rest of this fight')}
    <button class="btn end-turn ${playerTurn && !anyPlayable ? 'ready' : ''}" data-action="endturn" ${playerTurn ? '' : 'disabled'}>
      ${playerTurn ? 'End Turn' : 'Enemy Turn'}<small>E</small>
    </button>
  </div>`;
}

// ---------------------------------------------------------------- rooms

function viewReward() {
  const r = app.reward;
  const cards = r.cards
    .map((card, i) => `<button class="choice" data-action="reward" data-arg="${i}">${cardHtml(card, { key: String(i + 1) })}</button>`)
    .join('');
  return `${topbar()}
  <div class="room reward-room">
    <div class="room-head">
      <h2>${r.kind === 'elite' ? 'Spoils of the Elite' : 'Spoils of Battle'}</h2>
      <div class="gold-line">${ico('coin')} +${r.gold} gold collected</div>
      <p class="sub">Add one card to your ledger — or keep your deck lean.</p>
    </div>
    <div class="choice-row">${cards}</div>
    <div class="room-foot">
      <button class="btn btn-ghost" data-action="skip">Skip card <small>S</small></button>
      <span class="deck-note">Deck: ${app.run.deck.length} cards</span>
    </div>
  </div>`;
}

function campfireArt() {
  return `<div class="campfire"><i class="log1"></i><i class="log2"></i><i class="fl f1"></i><i class="fl f2"></i><i class="fl f3"></i><i class="glow"></i></div>`;
}

function viewRest() {
  const run = app.run;
  const heal = Math.ceil(run.maxHp * 0.3);
  const upgradable = run.deck.some((c) => !c.up);
  const body = app.rest.done
    ? `<p class="result">${app.rest.msg}</p><button class="btn btn-big" data-action="continue">Continue <small>Enter</small></button>`
    : `<div class="rest-options">
        <button class="option" data-action="restHeal">${ico('heart')}<b>Rest</b><span>Heal ${heal} HP (${run.hp}/${run.maxHp})</span></button>
        <button class="option" data-action="restUpgrade" ${upgradable ? '' : 'disabled'}>${ico('anvil')}<b>Temper</b><span>Upgrade a card in your deck</span></button>
      </div>`;
  return `${topbar()}
  <div class="room rest-room">
    ${campfireArt()}
    <h2>A Quiet Campfire</h2>
    <p class="sub">The archive's heat is gentler here. You may rest, or temper a card in the coals.</p>
    ${body}
  </div>`;
}

function viewShop() {
  const run = app.run;
  const s = app.shop;
  const items = s.items
    .map((it, i) => {
      const afford = run.gold >= it.price;
      return `<div class="shop-item ${it.sold ? 'sold' : ''} ${afford ? '' : 'poor'}">
        <button class="choice" ${it.sold ? 'disabled' : `data-action="buy" data-arg="${i}"`}>${cardHtml(it.card)}</button>
        <div class="price">${it.sold ? 'Sold' : `${ico('coin')}${it.price}${it.sale ? ' <em>sale</em>' : ''}`}</div>
      </div>`;
    })
    .join('');
  return `${topbar()}
  <div class="room shop-room">
    <div class="room-head">
      <h2>The Cinder Exchange</h2>
      <p class="sub">A merchant made of banked coals counts your coins twice. Everything has a price.</p>
    </div>
    <div class="shop-row">${items}</div>
    <div class="services">
      <button class="option small" data-action="removeSvc" ${s.removed || run.gold < s.removePrice ? 'disabled' : ''}>${ico('exhaust')}<b>Strike a Card</b><span>${s.removed ? 'Done' : `Remove a card · ${s.removePrice} gold`}</span></button>
      <button class="option small" data-action="tonic" ${s.tonicSold || run.gold < s.tonicPrice ? 'disabled' : ''}>${ico('heart')}<b>Ember Tonic</b><span>${s.tonicSold ? 'Sold' : `Heal 15 HP · ${s.tonicPrice} gold`}</span></button>
      <button class="btn" data-action="continue">Leave <small>Enter</small></button>
    </div>
  </div>`;
}

function viewEvent() {
  const ev = app.event;
  const run = app.run;
  const body = ev.done
    ? `<p class="result">${ev.result}</p><button class="btn btn-big" data-action="continue">Continue <small>Enter</small></button>`
    : `<div class="event-choices">${ev.def.choices
        .map((ch, i) => {
          const ok = !ch.can || ch.can(run);
          return `<button class="option wide" data-action="choice" data-arg="${i}" ${ok ? '' : 'disabled'}><b>${i + 1}. ${ch.label}</b><span>${ch.detail}</span></button>`;
        })
        .join('')}</div>`;
  return `${topbar()}
  <div class="room event-room">
    <div class="event-art c-art art-${ev.def.art}"><i></i><s></s></div>
    <div class="event-body">
      <div class="event-kicker">${ico('event')} An unknown page</div>
      <h2>${ev.def.title}</h2>
      <p class="event-text">${ev.def.text}</p>
      ${body}
    </div>
  </div>`;
}

function viewEnd() {
  const run = app.run;
  const won = run.result === 'won';
  const s = run.stats;
  const route = run.path
    .map((id) => {
      const n = nodeById(run, id);
      return `<span class="node node-${n.type} mini visited" title="Floor ${n.col + 1}: ${ROOM_INFO[n.type].name}">${ico(n.type)}</span>`;
    })
    .join('<i class="route-dash"></i>');
  const score = run.floor * 40 + s.slain * 15 + s.damage + (won ? 500 : 0) + s.elites * 60;
  const tiles = [
    ['Floors climbed', `${run.floor} / ${COLS}`],
    ['Foes struck out', s.slain],
    ['Damage dealt', s.damage],
    ['Biggest hit', s.biggest],
    ['Cards played', s.played],
    ['Turns taken', s.turns],
    ['Elites slain', s.elites],
    ['Gold earned', s.gold],
  ]
    .map(([k, v]) => `<div class="tile"><b>${v}</b><span>${k}</span></div>`)
    .join('');
  const counts = {};
  for (const c of run.deck) {
    const name = cardName(c);
    counts[name] = (counts[name] ?? 0) + 1;
  }
  const deck = sortCards(run.deck)
    .filter((c, i, arr) => arr.findIndex((o) => cardName(o) === cardName(c)) === i)
    .map((c) => `<span class="deck-chip chip-${CARDS[c.id].type}">${cardName(c)}${counts[cardName(c)] > 1 ? ` ×${counts[cardName(c)]}` : ''}</span>`)
    .join('');
  return `<div class="end-wrap ${won ? 'won' : 'lost'}">
    <div class="embers end-embers">${Array.from({ length: 20 }, (_, i) => `<span style="left:${(i * 53) % 100}%;--d:${6 + (i % 5)}s;--delay:${-i * 0.6}s;--s:${3 + (i % 3) * 2}px;--drift:${((i % 5) - 2) * 25}px"></span>`).join('')}</div>
    <div class="end-kicker">${won ? 'Run complete' : 'Run over'} · seed ${run.seed}</div>
    <h1>${won ? 'The Ledger Is Balanced' : 'Your Ink Runs Dry'}</h1>
    <p class="sub">${won ? 'The Ash Auditor crumbles into a drift of grey pages. Every debt is paid in fire.' : `You fell on floor ${run.floor}, in ${ACTS[actOf(Math.max(0, run.floor - 1))].title}. The archive keeps what it takes.`}</p>
    <div class="route">${route}${won ? '' : '<i class="route-dash"></i><span class="route-end">✕</span>'}</div>
    <div class="score">Ledger score <b>${score}</b></div>
    <div class="tiles">${tiles}</div>
    <div class="deck-strip"><span class="ds-head">Final deck · ${run.deck.length} cards</span>${deck}</div>
    <div class="end-buttons">
      <button class="btn btn-big" data-action="newrun">New Run <small>Enter</small></button>
      <button class="btn btn-ghost" data-action="title">Title</button>
    </div>
  </div>`;
}

// ---------------------------------------------------------------- overlay

function viewOverlay() {
  const o = app.ui.overlay;
  const picking = o.mode === 'upgrade' || o.mode === 'remove';
  const cards = sortCards(o.cards ?? app.run.deck).filter((c) => (o.mode === 'upgrade' ? !c.up : true));
  const grid = cards.length
    ? cards
        .map((card) =>
          picking
            ? `<button class="pick pick-${o.mode}" data-action="pick" data-arg="${card.uid}">${cardHtml(card, { preview: o.mode === 'upgrade' })}<span class="pick-tag">${o.mode === 'upgrade' ? 'Upgrade' : 'Remove'}</span></button>`
            : `<div class="pick">${cardHtml(card)}</div>`,
        )
        .join('')
    : '<p class="empty">No cards here.</p>';
  return `<div class="ov-back" data-action="close"></div>
  <div class="ov-panel">
    <div class="ov-head"><h2>${o.title}</h2><span>${o.sub ?? `${cards.length} card${cards.length === 1 ? '' : 's'}`}</span>
      <button class="btn btn-ghost" data-action="close">${picking ? 'Cancel' : 'Close'} <small>Esc</small></button></div>
    <div class="ov-grid">${grid}</div>
  </div>`;
}

// ---------------------------------------------------------------- entry

const VIEWS = { title: viewTitle, map: viewMap, combat: viewCombat, reward: viewReward, rest: viewRest, shop: viewShop, event: viewEvent, end: viewEnd };

function render() {
  const screen = document.getElementById('screen');
  screen.className = `screen screen-${app.screen}`;
  screen.innerHTML = VIEWS[app.screen]();
  const overlay = document.getElementById('overlay');
  overlay.className = app.ui.overlay ? 'open' : '';
  overlay.innerHTML = app.ui.overlay ? viewOverlay() : '';
  flush();
}
