# Halcyon Reach — a space exploration game

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Dimasapn-ai/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Dimasapn-ai/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original 2D space exploration game, built for the make.fun bounty
**“Make the best space exploration game”** (`best-space-exploration-game-20261204-1200`).

You pilot the survey ship **Kestrel** through the **Halcyon Reach**, a small
solar system of five uncharted worlds orbiting the star Solace. Your survey
window is **8 minutes**: scan each world, harvest what it offers, mind your
fuel — then bring the Kestrel home to Beacon Station.

## How to play

Serve `game/` with any static server and open `index.html` in a desktop
browser (or run `node serve.ts` and open http://localhost:8080). No network
requests, no build step — plain HTML, CSS and vanilla JavaScript.

| Input | Action |
| --- | --- |
| `W` / `↑` | Fire the main engine (burns fuel) |
| `A` / `D` or `←` / `→` | Steer |
| `E` | Fire a scan pulse (charts worlds in range) |
| `F` | Dock / harvest when close and slow to a world or the station |
| Click a world | Set a nav target (distance readout) |
| Mouse wheel | Zoom the view |
| `P` | Pause · `M` | Mute |

## The mission

- **Chart all five worlds** — Cindral (volcanic, fuel), Mirelle (ocean,
  signal archive), Thessa (ice, cryo-crystal ore), Vorrak (ringed gas giant,
  derelict station), Durn (ruined rock, relic alloy) — by scanning them.
- **Harvest** fuel, ore and data: each world gives up one resource, once.
- **Survive the Reach**: gravity pulls you toward Solace and the planets,
  the asteroid belt between Mirelle and Thessa bites, and flying too close
  to the star cooks your hull.
- **Come home**: dock at Beacon Station with all five worlds charted to
  complete the survey. Score comes from data, ore, hull and time left.

Lose the ship (hull zero), run dry and drift (fuel zero), or let the survey
window close, and the mission is lost.

## What is in the game

- A living system: orbiting planets and station, drifting asteroids,
  twinkling starfield, gravity wells, visible thrust and drift.
- A scan that answers: an expanding pulse that charts worlds, flashes
  them on the map and writes discoveries into the log.
- A discovery log, a system minimap, fuel/hull gauges, cargo figures,
  a mission clock and a nav target — the whole fiction in one frame.
- Synthesized sound (WebAudio, no audio files): scan pings, discovery
  chimes, harvest ticks, impacts and an engine hum. `M` mutes.

## Layout

```
game/
  index.html        the page
  css/style.css     the page around the canvas
  src/config.js     tuning + the Halcyon Reach system definition
  src/world.js      star, planets, station, asteroids, gravity
  src/ship.js       the Kestrel: thrust, drift, collisions
  src/scan.js       scan pulse + harvest channel
  src/log.js        the discovery log
  src/input.js      keyboard + mouse state
  src/audio.js      synthesized WebAudio sounds
  src/render.js     every frame: space, ship, HUD, log, screens
  src/shots.js      deterministic ?shot= scenes for screenshots
  src/main.js       game loop, state machine, score, win/lose
main.ts             hands the entry in (copies game/ + screenshots/,
                    writes dossier.json with vendor/makefun-game.ts)
serve.ts            tiny local static server (node serve.ts)
screenshots/        4 renders of the game's own code in a browser
```

Screenshots were taken with headless Chromium against the game itself:
`1-title` (title / how to play), `2-flight` (mid-flight with HUD and log),
`3-discovery` (scan pulse at Thessa), `4-victory` (survey complete).

## License

MIT — see [LICENSE](LICENSE). All names, art and sound are original.
