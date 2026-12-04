// shots.js — deterministic screenshot scenes, driven by ?shot=title|flight|
// discovery|victory. Only used when the page is loaded with that query
// parameter; normal play never touches it. Each scene arranges the game
// into a readable moment, then the loop runs on from there.

import { CONFIG, FLAVOR } from './config.js';
import { planetById, allCharted } from './world.js';

function seedLog(game, addLogEntry) {
  // The log the pilot has already built up by this point in the mission.
  addLogEntry(FLAVOR.launch, 'info');
}

export function setupShot(shot) {
  return function applyShot(game, helpers) {
    const { launch, doScan, addLogEntry } = helpers;
    const ship = game.ship;
    const world = game.world;

    if (shot === 'title') {
      // The title screen over the drifting system — nothing to arrange.
      return;
    }

    if (shot === 'flight') {
      // Mid-flight: two minutes in, Cindral charted, en route to Mirelle,
      // fuel already a decision, exhaust trailing behind the ship.
      game.phase = 'playing';
      game.missionTime = 150;
      game.timeLeft = CONFIG.missionSeconds - 150;
      seedLog(game, addLogEntry);
      const cindral = planetById(world, 'cindral');
      cindral.charted = true;
      addLogEntry("Cindral charted — Volcanic world. Magma vents bleed heat into the dark — raw fuel, free for the taking.", 'discovery');
      addLogEntry('Set course for Mirelle. Fuel at 62% — Cindral is behind us now.', 'info');
      // Park the camera on the Kestrel just off Cindral, burning toward
      // Mirelle, so a world worth reaching is in the frame.
      ship.x = cindral.x + 320;
      ship.y = cindral.y - 180;
      ship.vx = 95;
      ship.vy = -40;
      ship.angle = -0.4;
      ship.fuel = 62;
      ship.hull = 88;
      ship.ore = 10;
      ship.data = 20;
      ship.thrusting = true;
      for (let i = 0; i < 14; i++) {
        ship.trail.push({
          x: ship.x - Math.cos(ship.angle) * (18 + i * 7),
          y: ship.y - Math.sin(ship.angle) * (18 + i * 7),
          life: 0.45 - i * 0.02,
        });
      }
      game.navTarget = { kind: 'planet', target: planetById(world, 'mirelle') };
      game.camera.zoom = 1.0;
      game.charted = 1;
      return;
    }

    if (shot === 'discovery') {
      // The discovery moment: a scan pulse ringing out from the Kestrel as
      // she closes on Thessa, two worlds already charted, cargo building.
      game.phase = 'playing';
      game.missionTime = 262;
      game.timeLeft = CONFIG.missionSeconds - 262;
      seedLog(game, addLogEntry);
      const cindral = planetById(world, 'cindral');
      const mirelle = planetById(world, 'mirelle');
      const thessa = planetById(world, 'thessa');
      cindral.charted = true;
      mirelle.charted = true;
      thessa.charted = true;
      thessa.scanFlash = 1.0;
      addLogEntry("Cindral charted — Volcanic world. Magma vents bleed heat into the dark — raw fuel, free for the taking.", 'discovery');
      addLogEntry('Mirelle charted — Ocean world. A repeating signal rises from the deep — not natural, not noise.', 'discovery');
      addLogEntry('Thessa charted — Ice world. Crystals grow in perfect lattices across the frozen plains.', 'discovery');
      addLogEntry('Scan pulse away — Thessa reads rich in cryo-crystal ore. Closing to harvest.', 'info');
      // Park the ship just off Thessa, slow, with a scan pulse expanding.
      ship.x = thessa.x + thessa.radius + 34;
      ship.y = thessa.y - 20;
      ship.vx = 12;
      ship.vy = 6;
      ship.angle = Math.PI;
      ship.fuel = 71;
      ship.hull = 94;
      ship.ore = 25;
      ship.data = 40;
      game.scanner.pulse = { x: ship.x, y: ship.y, radius: 260 };
      game.scanner.cooldown = 1.4;
      game.camera.zoom = 1.0;
      game.charted = 3;
      return;
    }

    if (shot === 'victory') {
      // The survey complete: every world charted, home at Beacon Station.
      game.phase = 'playing';
      game.missionTime = 337;
      game.timeLeft = CONFIG.missionSeconds - 337;
      for (const p of world.planets) p.charted = true;
      game.charted = 5;
      ship.data = 120;
      ship.ore = 55;
      ship.fuel = 46;
      ship.hull = 82;
      ship.x = world.station.x + 60;
      ship.y = world.station.y + 30;
      ship.vx = 0;
      ship.vy = 0;
      addLogEntry(FLAVOR.launch, 'info');
      addLogEntry('Durn charted — Ruined rock. Ruins older than any chart — walls that hum when the sun hits them.', 'discovery');
      addLogEntry('All five worlds charted. Bring her home, pilot.', 'good');
      addLogEntry('Docked at Beacon Station — tanks full, hull patched, systems green.', 'good');
      game.phase = 'won';
      game.endReason = FLAVOR.victory;
      game.score.total = ship.data * 10 + ship.ore * 8 + Math.round(game.timeLeft) * 2 + Math.round(ship.hull);
      void allCharted;
      void launch;
      void doScan;
      return;
    }

    // Unknown ?shot= value: play normally.
  };
}
