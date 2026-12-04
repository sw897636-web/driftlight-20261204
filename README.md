# Driftlight

[![Driftlight on make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Driftlight rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sw897636-web/driftlight-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Driftlight reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sw897636-web/driftlight-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Driftlight** is a solar-sail survey game for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). You fly the survey drone *Wisp* through the Driftlight Reach: scan first, spend fuel only on what pays, and be docked at Anchor before the relay window closes.

## How to play

Open `game/index.html` in a desktop browser — no build step, no network, no server needed. Click **Launch** and fly.

- **W / Up** — main thrust (burns fuel, watch the flame and drift)
- **S / Down** — retro thrust / brake (burns fuel slower)
- **A / D or Left / Right** — turn
- **Click a site** — scan it (in sensor range): reveals type, estimated yield, danger
- **E** — land / collect a scanned site while docked (slow, within 40u)
- **Right-click** — drop a waypoint guide line
- **Esc** — pause · **hold Enter at Anchor** — end the survey early

## The loop

Fuel (0–100) and a 4:00 mission clock make every route a decision: far sites pay more but cost the return trip. Only docking at Anchor refills fuel completely; rare Cold Caches give +30 in the wild. Landing on a Hollow Hulk or a Fracture reveals a clue that charts a new, previously hidden site — discoveries change the next move. Win by being docked at Anchor when the clock hits zero ("Signal Received"); run out of time in the wild ("Signal Lost") or run dry and adrift, and the survey is lost.

## Structure

Pure static files under `game/` — one job per file:

- `game/src/constants.js` — tuning numbers and palette
- `game/src/site.js` — site type table (yields, danger, clue rules)
- `game/src/input.js` — keyboard/mouse capture, screen-to-world mapping
- `game/src/ship.js` — Newtonian flight, fuel burn, docking
- `game/src/world.js` — site generation, camera, fog of war
- `game/src/scanner.js` — scan pulse and land/collect
- `game/src/discoveryLog.js` — log entries and the log panel
- `game/src/hud.js` — fuel/clock/cargo/charted readouts and popups
- `game/src/renderer.js` — starfield, planets, ship, particles
- `game/src/screens.js` — title / pause / win / lose screens
- `game/src/game.js` — state machine, update/render, win/lose
- `game/src/main.js` — canvas setup and the requestAnimationFrame loop

`main.ts` (Node 22 stdlib only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `buildDossier`. Run it twice to confirm byte-identical output: `MAKEFUN_OUTPUT_DIR=out node main.ts`.
