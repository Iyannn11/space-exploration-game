# STARFALL SALVAGE

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Iyannn11/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Iyannn11/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

https://make.fun/bounty/best-space-exploration-game-20261204-1200

A top-down 2D space exploration game. You fly a salvage ship through the
Solarek system — **8 planets, 24 salvage sites, 6 resources, 12 missions**.
Fuel is limited, so every route is a decision: burn fuel to reach a rich site,
or save it and chain gravity assists instead.

## The hook: SLINGSHOT ×3

Fly fast through a planet's assist ring to chain a gravity assist. Each
assist in a row raises your salvage multiplier — ×1 → ×2 → ×3 — and every
salvage while the chain is hot pays the multiplied yield. A ×3 salvage of a
1,000-Gas site is 3,000 Gas in one haul.

## How to win

Collect **12,000 ore-equivalent** (Ore, Ice, Gas, Alloy, Relic and Data all
count, weighted by value) — or visit **all 8 planets** for the Grand Tour.
The final score adds bonuses for planets visited, sites salvaged, missions
done and your best slingshot chain.

## How to play

- **WASD / arrow keys** — thrust (burns fuel, ship drifts with momentum)
- **Mouse click** — scan a planet or a diamond-marked site
- **E** — salvage the nearest site in range (costs 5 fuel, pays the slingshot multiplier)
- **R** — refine 10 Ice into +25 fuel (salvaging Ice also adds fuel)
- **Scroll** — zoom the camera
- **ESC** — close the scan panel

## Run it

Serve `game/` with any static HTTP server and open `game/index.html` in
desktop Chrome. The game is fully offline: every script, style and asset is
local, with no network requests. The art is all drawn in code — parallax
starfield, nebulae, gradient planets with atmosphere glow, and a ship with a
thrust flame and trail.

## Files

- `game/index.html` — page and HUD shell
- `game/style.css` — dark cockpit HUD styling
- `game/src/config.js` — planets, sites, resources, missions
- `game/src/world.js` — the star system, orbits, ore-equivalent score
- `game/src/ship.js` — thrust physics, fuel, gravity-assist chain
- `game/src/input.js` — keyboard and mouse
- `game/src/log.js` — discovery log, missions, final score
- `game/src/render.js` — canvas drawing and HUD updates
- `game/src/main.js` — game loop, salvaging, win check, demo states
