// scan.js — the survey scanner and the harvest channel.
// One job: answer "what is out there?" and let the pilot take what it finds.

import { CONFIG } from './config.js';

export function createScanner() {
  return {
    cooldown: 0,
    pulse: null,      // expanding ring: { x, y, radius }
    harvest: null,    // active channel: { target, secondsLeft, total }
  };
}

// Fire a scan pulse. Returns the planets it reaches (for the log / scoring).
export function fireScan(scanner, ship, world) {
  if (scanner.cooldown > 0 || ship.fuel < CONFIG.fuelScanCost) return null;
  scanner.cooldown = CONFIG.scanCooldown;
  ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelScanCost);
  scanner.pulse = { x: ship.x, y: ship.y, radius: 0 };
  const found = [];
  for (const p of world.planets) {
    const dist = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (dist < CONFIG.scanRadius + p.radius) {
      found.push(p);
      if (!p.charted) {
        p.charted = true;
        p.scanFlash = 1.2;
        ship.data += 10;
        found[found.length - 1] = p;
      } else {
        p.scanFlash = 0.6;
      }
    }
  }
  return found;
}

export function updateScanner(scanner, ship, world, dt, events) {
  if (scanner.cooldown > 0) scanner.cooldown -= dt;
  if (scanner.pulse) {
    scanner.pulse.radius += CONFIG.scanPulseSpeed * dt;
    if (scanner.pulse.radius > CONFIG.scanRadius + 160) scanner.pulse = null;
  }

  // Harvest channel: hold still near a world and press F to start.
  if (scanner.harvest) {
    const h = scanner.harvest;
    const target = h.target;
    const dist = Math.hypot(ship.x - target.x, ship.y - target.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    const range = target.radius + CONFIG.harvestRange;
    if (dist > range || speed > CONFIG.harvestMaxSpeed * 1.6 || ship.thrusting) {
      scanner.harvest = null;
      events.push({ type: 'harvestInterrupted' });
    } else {
      h.secondsLeft -= dt;
      if (Math.random() < dt * 6) events.push({ type: 'harvestTick' });
      if (h.secondsLeft <= 0) {
        scanner.harvest = null;
        events.push({ type: 'harvestDone', target });
      }
    }
  }
}

// Can the ship start a harvest at this target right now?
export function harvestTargetAt(ship, world) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.harvestMaxSpeed) return null;
  // Beacon Station first: refuel + repair.
  const sd = Math.hypot(ship.x - world.station.x, ship.y - world.station.y);
  if (sd < world.station.radius + CONFIG.harvestRange) return { kind: 'station', target: world.station };
  for (const p of world.planets) {
    const dist = Math.hypot(ship.x - p.x, ship.y - p.y);
    if (dist < p.radius + CONFIG.harvestRange) return { kind: 'planet', target: p };
  }
  return null;
}

export function startHarvest(scanner, found) {
  if (!found) return false;
  if (found.kind === 'station') {
    scanner.harvest = { target: found.target, kind: 'station', secondsLeft: 1.2, total: 1.2 };
  } else {
    scanner.harvest = { target: found.target, kind: 'planet', secondsLeft: CONFIG.harvestSeconds, total: CONFIG.harvestSeconds };
  }
  return true;
}

// Apply a finished harvest to the ship's stores. Returns a log line.
export function applyHarvest(ship, harvest) {
  const t = harvest.target;
  if (harvest.kind === 'station') {
    ship.fuel = CONFIG.fuelMax;
    ship.hull = CONFIG.hullMax;
    return 'Docked at Beacon Station — tanks full, hull patched, systems green.';
  }
  if (t.harvested) return `${t.name} already gave up its ${t.resourceLabel.toLowerCase()} — nothing left to take.`;
  t.harvested = true;
  if (t.resource === 'fuel') {
    ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + t.harvestYield);
    return `Siphoned ${t.harvestYield} fuel from ${t.name}'s magma vents. Tanks at ${Math.round(ship.fuel)}%.`;
  }
  if (t.resource === 'ore') {
    ship.ore += t.harvestYield;
    return `Mined ${t.harvestYield} units of ${t.resourceLabel.toLowerCase()} on ${t.name}. Cargo: ${ship.ore} ore.`;
  }
  ship.data += t.harvestYield;
  return `Downloaded ${t.harvestYield} data from ${t.name}. Archive: ${ship.data} data.`;
}
