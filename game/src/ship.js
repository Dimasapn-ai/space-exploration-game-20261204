// ship.js — the survey ship Kestrel: thrust, drift, gravity, collisions.
// One job: move the ship and keep its fuel, hull and cargo honest.

import { CONFIG, STAR } from './config.js';
import { gravityAt } from './world.js';

export function createShip(world) {
  // Start parked just off Beacon Station.
  return {
    x: world.station.x + 70,
    y: world.station.y + 40,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    ore: 0,
    data: 0,
    thrusting: false,
    turning: 0,
    trail: [],           // engine exhaust points, for the visible thrust
    stranded: false,
    heatWarning: false,
  };
}

export function updateShip(ship, world, input, dt, events) {
  const turningLeft = input.down('a') || input.down('ArrowLeft');
  const turningRight = input.down('d') || input.down('ArrowRight');
  const thrusting = (input.down('w') || input.down('ArrowUp')) && ship.fuel > 0;

  ship.turning = turningLeft ? -1 : turningRight ? 1 : 0;
  ship.angle += ship.turning * CONFIG.shipTurnRate * dt;

  // Gravity always pulls; thrust adds on top. That is the drift you can see.
  const g = gravityAt(world, ship.x, ship.y);
  ship.vx += g.ax * dt;
  ship.vy += g.ay * dt;

  if (thrusting) {
    ship.vx += Math.cos(ship.angle) * CONFIG.shipThrust * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.shipThrust * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurnPerSecond * dt);
  }
  ship.thrusting = thrusting;

  // Gentle drag so the ship eventually settles instead of drifting forever.
  const drag = Math.pow(0.12, dt);
  ship.vx *= 1 - (1 - drag) * 0.12;
  ship.vy *= 1 - (1 - drag) * 0.12;

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Exhaust trail: remember where the tail was, fade it out.
  const tailX = ship.x - Math.cos(ship.angle) * 18;
  const tailY = ship.y - Math.sin(ship.angle) * 18;
  if (thrusting) {
    ship.trail.push({ x: tailX, y: tailY, life: 0.45 });
  }
  for (let i = ship.trail.length - 1; i >= 0; i--) {
    ship.trail[i].life -= dt;
    if (ship.trail[i].life <= 0) ship.trail.splice(i, 1);
  }
  if (ship.trail.length > 60) ship.trail.splice(0, ship.trail.length - 60);

  // The star cooks anything that flies too close.
  const distToStar = Math.hypot(ship.x, ship.y);
  ship.heatWarning = distToStar < STAR.radius + CONFIG.starHeatRadius;
  if (ship.heatWarning) {
    ship.hull -= CONFIG.starHeatDamage * dt;
    events.push({ type: 'heat' });
  }

  // Asteroid impacts: damage, bounce, and a shove.
  for (const a of world.asteroids) {
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = a.size + CONFIG.shipRadius;
    if (dist < minDist && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = a.x + nx * minDist;
      ship.y = a.y + ny * minDist;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.7 * into * nx;
        ship.vy -= 1.7 * into * ny;
      }
      ship.hull -= CONFIG.asteroidDamage;
      events.push({ type: 'asteroid', x: ship.x, y: ship.y });
    }
  }

  // Bumping a planet is a soft bounce, not a crash — but it hurts a little.
  for (const p of world.planets) {
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const dist = Math.hypot(dx, dy);
    const minDist = p.radius + CONFIG.shipRadius;
    if (dist < minDist && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = p.x + nx * minDist;
      ship.y = p.y + ny * minDist;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
        ship.hull -= 4;
        events.push({ type: 'bump', planet: p });
      }
    }
  }

  if (ship.hull <= 0) {
    ship.hull = 0;
    events.push({ type: 'hullLost' });
  }
  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 8) {
    ship.stranded = true;
  }
  return ship;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
