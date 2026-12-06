# STARFALL — The Keplar Reach

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/2148253898z-hub/starfall-keplar-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/2148253898z-hub/starfall-keplar-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game for the make.fun bounty
[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
($175, ends 2026-12-07 20:00 CST / 2026-12-07 12:00 UTC).

## How to play

Pilot a survey ship across the Keplar Reach, a seed-generated star sector
(5200×5200). Survey all 9 planets and recover 5 relics to open the Aurora
Gate and win.

- **Move:** WASD / arrow keys to thrust, Space to brake, click to set an
  autopilot waypoint, E to scan / dock, P to pause, M to mute, R to restart.
- **Resources:** Fuel (burned by thrust, refilled by docking at Haven Relay
  or picking up fuel cells), Hull (damaged by asteroid impacts and solar
  flares, repaired by docking), Credits, Relics 0/5, Surveyed 0/9, Score.
- **Lose:** hull reaches zero, or fuel runs out and you drift.
- **Map:** seed-generated star system with stars, orbiting planets, rings,
  nebulae, an asteroid belt, anomalies and a supply station; HUD resource
  bars, a minimap, and a Discovery Log.

## Run it

The game is fully offline — no network requests, all code, art and sound
are local files or generated in code.

```sh
# serve the game directory (any static server works)
node serve.ts
# then open http://localhost:8000/game/index.html in a desktop browser
```

Screenshot mode: open `game/index.html?shot=start|play|end&seed=1` — the
autopilot plays through the scene by the real game rules.

## Files

- `main.ts` — entrypoint: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` (deterministic, byte-identical on re-runs).
- `game/index.html` + `game/src/` — the whole game (config, random, world,
  input, render, audio, shots, main).
- `screenshots/` — 3 screenshots (start / play / end), 1280×480, taken in a
  real browser with the game running (start screen, a survey in progress,
  and the victory screen).
- `vendor/makefun-game.ts` — kit file, copied verbatim.
- `serve.ts`, `shots.json` — local server and screenshot-scene definitions.

## License

MIT — see `LICENSE`.
