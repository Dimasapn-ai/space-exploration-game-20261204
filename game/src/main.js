// main.js — the game loop and the state machine (title / playing / won / lost).
// One job: own the frame, the mission clock, the score and the win/lose rules.

import { CONFIG, FLAVOR } from './config.js';
import { createWorld, updateWorld, chartedCount, allCharted } from './world.js';
import { createShip, updateShip } from './ship.js';
import { createScanner, fireScan, updateScanner, harvestTargetAt, startHarvest, applyHarvest } from './scan.js';
import { createLog, addLog } from './log.js';
import { createInput } from './input.js';
import { render } from './render.js';
import {
  unlockAudio, playClick, playScanPing, playDiscovery, playHarvestTick,
  playHarvestDone, playThud, playAlarm, playWin, playLose,
  startThrustHum, stopThrustHum, toggleMute,
} from './audio.js';

export function startGame(canvas, shotSetup) {
  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);

  const game = {
    phase: 'title',           // title | playing | won | lost
    paused: false,
    world: createWorld(20261204),
    ship: null,
    scanner: createScanner(),
    log: createLog(),
    input,
    camera: { x: 0, y: 0, zoom: CONFIG.zoomDefault, screenW: CONFIG.canvasWidth, screenH: CONFIG.canvasHeight },
    missionTime: 0,
    timeLeft: CONFIG.missionSeconds,
    charted: 0,
    navTarget: null,
    mouseWorld: null,
    harvestTarget: null,
    endReason: '',
    score: { total: 0 },
    muted: false,
  };
  game.ship = createShip(game.world);

  // Clickable HUD button rects (screen space), for mouse users.
  const scanButton = { x: CONFIG.canvasWidth - 236, y: CONFIG.canvasHeight - 116, w: 220, h: 34 };
  const harvestButton = { x: CONFIG.canvasWidth - 236, y: CONFIG.canvasHeight - 74, w: 220, h: 34 };

  function screenToWorld(sx, sy) {
    return {
      x: (sx - CONFIG.canvasWidth / 2) / game.camera.zoom + game.camera.x,
      y: (sy - CONFIG.canvasHeight / 2) / game.camera.zoom + game.camera.y,
    };
  }

  function launch() {
    game.phase = 'playing';
    addLog(game.log, 0, FLAVOR.launch, 'info');
    playClick();
  }

  function endGame(won, reason) {
    game.phase = won ? 'won' : 'lost';
    game.endReason = reason;
    stopThrustHum();
    game.score.total = computeScore(game);
    if (won) playWin();
    else playLose();
  }

  function computeScore(g) {
    const dataPoints = g.ship.data * 10;
    const orePoints = g.ship.ore * 8;
    const timeBonus = Math.round(g.timeLeft) * 2;
    const hullBonus = Math.round(g.ship.hull);
    return dataPoints + orePoints + timeBonus + hullBonus;
  }

  function doScan() {
    const found = fireScan(game.scanner, game.ship, game.world);
    if (!found) return;
    playScanPing();
    if (found.length === 0) {
      addLog(game.log, game.missionTime, 'Scan pulse fades into the dark — nothing in range.', 'info');
      return;
    }
    for (const p of found) {
      if (p.charted && p.scanFlash > 1) {
        // Just charted this one (scanFlash was set to 1.2 on first chart).
        addLog(game.log, game.missionTime, `${p.name} charted — ${p.kind}. ${p.discovery}`, 'discovery');
        playDiscovery();
      } else {
        addLog(game.log, game.missionTime, `${p.name}: ${p.kind}, ${p.resourceLabel} detected.`, 'info');
      }
    }
    game.charted = chartedCount(game.world);
  }

  function doHarvest() {
    const target = harvestTargetAt(game.ship, game.world);
    if (!target) return;
    if (target.kind === 'planet' && target.target.harvested) {
      addLog(game.log, game.missionTime, `${target.target.name} is tapped out — nothing left to take.`, 'warning');
      return;
    }
    if (startHarvest(game.scanner, target)) playClick();
  }

  function handleClick() {
    const m = input.mouse;
    // HUD buttons first.
    if (m.x >= scanButton.x && m.x <= scanButton.x + scanButton.w && m.y >= scanButton.y && m.y <= scanButton.y + scanButton.h) {
      doScan();
      return;
    }
    if (m.x >= harvestButton.x && m.x <= harvestButton.x + harvestButton.w && m.y >= harvestButton.y && m.y <= harvestButton.y + harvestButton.h) {
      doHarvest();
      return;
    }
    // Otherwise: set a nav target on the nearest world/station under the click.
    const w = screenToWorld(m.x, m.y);
    let best = null;
    let bestDist = 90 / game.camera.zoom;
    const sd = Math.hypot(w.x - game.world.station.x, w.y - game.world.station.y);
    if (sd < bestDist) {
      best = { kind: 'station', target: game.world.station };
      bestDist = sd;
    }
    for (const p of game.world.planets) {
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d < p.radius + 60 / game.camera.zoom && d < bestDist + p.radius) {
        best = { kind: 'planet', target: p };
        bestDist = d;
      }
    }
    if (best) {
      game.navTarget = best;
      playClick();
    } else {
      game.navTarget = null;
    }
  }

  function handleEvents(events) {
    for (const e of events) {
      if (e.type === 'asteroid') {
        playThud();
        addLog(game.log, game.missionTime, 'Asteroid strike! Hull down — steer clear of the belt.', 'warning');
      } else if (e.type === 'bump') {
        playThud();
        addLog(game.log, game.missionTime, `Brushed ${e.planet.name} — hull scraped.`, 'warning');
      } else if (e.type === 'heat') {
        if (Math.random() < 0.02) playAlarm();
      } else if (e.type === 'harvestTick') {
        playHarvestTick();
      } else if (e.type === 'harvestInterrupted') {
        addLog(game.log, game.missionTime, 'Harvest interrupted — hold still and keep the engines off.', 'warning');
      } else if (e.type === 'hullLost') {
        endGame(false, FLAVOR.hullLost);
      }
    }
  }

  // The harvest-done event needs the kind (station vs planet); the scanner
  // records it when the channel starts.
  function update(dt) {
    // Mouse position in world space (for hover labels + nav clicks).
    game.mouseWorld = screenToWorld(input.mouse.x, input.mouse.y);

    // Zoom.
    if (input.mouse.wheel !== 0) {
      const factor = input.mouse.wheel > 0 ? 0.9 : 1.11;
      game.camera.zoom = Math.min(CONFIG.zoomMax, Math.max(CONFIG.zoomMin, game.camera.zoom * factor));
    }

    if (game.phase === 'title') {
      updateWorld(game.world, dt * 0.25);
      // Slow drift around the star so the title sits over the system.
      game.camera.x = Math.cos(game.world.time * 0.015) * 220;
      game.camera.y = Math.sin(game.world.time * 0.015) * 220;
      if (input.wasPressed('Enter') || input.wasPressed(' ') || input.wasPressed('click')) {
        unlockAudio();
        launch();
      }
      return;
    }

    if (game.phase === 'won' || game.phase === 'lost') {
      updateWorld(game.world, dt * 0.25);
      if (input.wasPressed('r')) {
        restart();
      }
      return;
    }

    // Playing.
    if (input.wasPressed('p')) {
      game.paused = !game.paused;
      if (game.paused) stopThrustHum();
      playClick();
    }
    if (input.wasPressed('m')) {
      game.muted = toggleMute();
    }
    if (game.paused) return;

    game.missionTime += dt;
    game.timeLeft = Math.max(0, CONFIG.missionSeconds - game.missionTime);

    const events = [];
    updateWorld(game.world, dt);
    updateShip(game.ship, game.world, input, dt, events);
    // The scanner needs to know the harvest kind for its done event.
    if (game.scanner.harvest) game.scanner.lastHarvestKind = game.scanner.harvest.kind;
    updateScanner(game.scanner, game.ship, game.world, dt, events);
    // Apply harvest completions here, where the kind is known.
    for (const e of events) {
      if (e.type === 'harvestDone') {
        const kind = game.scanner.lastHarvestKind || 'planet';
        const line = applyHarvest(game.ship, { target: e.target, kind });
        addLog(game.log, game.missionTime, line, 'good');
        playHarvestDone();
        game.scanner.lastHarvestKind = null;
        // Win: all five worlds charted and docked home at Beacon Station.
        if (kind === 'station' && allCharted(game.world)) {
          endGame(true, FLAVOR.victory);
        }
      }
    }
    handleEvents(events);

    if (input.wasPressed('e')) doScan();
    if (input.wasPressed('f')) doHarvest();
    if (input.wasPressed('click')) handleClick();

    game.harvestTarget = harvestTargetAt(game.ship, game.world);
    game.charted = chartedCount(game.world);

    // Thrust hum follows the engine.
    if (game.ship.thrusting) startThrustHum();
    else stopThrustHum();

    // Camera follows the ship.
    game.camera.x = game.ship.x;
    game.camera.y = game.ship.y;

    // Lose conditions.
    if (game.ship.stranded) {
      endGame(false, FLAVOR.stranded);
    } else if (game.timeLeft <= 0) {
      endGame(false, FLAVOR.timeUp);
    }
  }

  function restart() {
    game.world = createWorld((Math.random() * 1e9) | 0);
    game.ship = createShip(game.world);
    game.scanner = createScanner();
    game.log = createLog();
    game.missionTime = 0;
    game.timeLeft = CONFIG.missionSeconds;
    game.charted = 0;
    game.navTarget = null;
    game.phase = 'playing';
    game.paused = false;
    game.endReason = '';
    addLog(game.log, 0, FLAVOR.launch, 'info');
  }

  // Screenshot scenes: deterministic setups driven by ?shot=… (see shots.js).
  if (shotSetup) {
    shotSetup(game, { launch, doScan, addLogEntry: (text, kind) => addLog(game.log, game.missionTime, text, kind) });
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render(ctx, game);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return game;
}

// Boot: index.html wires the canvas up.
const canvas = document.getElementById('game');
if (canvas) {
  // The fallback line under the canvas is only for no-JS browsers.
  const fallback = document.getElementById('fallback');
  if (fallback) fallback.style.display = 'none';
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    // Loaded lazily so normal play never pays for the debug hook.
    import('./shots.js').then(({ setupShot }) => {
      startGame(canvas, setupShot(shot));
    });
  } else {
    startGame(canvas, null);
  }
}
