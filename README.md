# best-roguelike-deckbuilder-game-20261212-1600

**EMBER LEDGER** is an original roguelike deckbuilder set in a burning archive: pick a route through a branching map of battles, elites, events, shops and campfires across three acts, then face the Ash Auditor at the end. Read each foe's intent, spend 3 energy a turn on a hand of parchment cards, and build a deck around stacking Burn, exhausting cards for Block, or raw Strength. Everything is drawn with CSS and the sound is synthesized with WebAudio; there are no assets and no network requests.

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/baltikano9/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/baltikano9/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Run it from the repo root, or open `game/index.html` directly in desktop Chrome. To play it from a local server, run `node serve.ts` (port 8123; `--port` changes it).

Controls: click a card to play it (targeted cards then need you to click an enemy) · `1`–`9` select a card · `←`/`→` + `Enter` pick a target · `E` end turn · `D` view your deck · `Esc` cancel · `M` toggle sound.

Staged screenshot scenes: `?shot=play`, `?shot=start`, `?shot=mid`, `?shot=end` (also `?shot=reward`, `?shot=shop`), plus an optional `&seed=N`. Each one sets `window.__ready = true` once it has drawn.

### Code layout (`game/src/`)

| file | job |
| --- | --- |
| `cards.js` | 26 card definitions, costs, text, effects |
| `enemies.js` | bestiary, intents and AI, encounter tables |
| `combat.js` | combat rules: piles, energy, damage, statuses, turns |
| `map.js` | branching 12-floor map generation across 3 acts |
| `run.js` | run state: HP, gold, deck, path, stats |
| `rooms.js` | card rewards, shop stock, events |
| `flow.js` | game controller: screens, turn pacing, actions |
| `render.js` | DOM rendering of every screen |
| `fx.js` | floating numbers, flashes, shake, card flight |
| `audio.js` | synthesized WebAudio blips |
| `shots.js` | deterministic screenshot scenes |
| `main.js` | boot, stage scaling, mouse/keyboard input |

<sub>Entered on [make.fun](https://make.fun/?ref=ftn0yn4s&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
