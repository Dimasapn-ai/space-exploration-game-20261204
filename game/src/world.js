// world.js — the Halcyon Reach itself: star, planets, station, asteroids,
// background stars. One job: build the system and move it (orbits, drift).

import { ASTEROID_BELT, PLANETS, STAR, STATION } from './config.js';

// mulberry32 — a tiny seeded PRNG so screenshot scenes are reproducible.
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorld(seed) {
  const rand = makeRandom(seed);

  // Background starfield: fixed in world space, drawn far behind everything.
  const stars = [];
  for (let i = 0; i < 520; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 300 + rand() * 4600;
    stars.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      size: 0.6 + rand() * 1.8,
      twinkle: rand() * Math.PI * 2,
      tint: rand() < 0.12 ? '#ffd9a0' : rand() < 0.2 ? '#a8d8ff' : '#ffffff',
    });
  }

  // Planets start spread around their orbits.
  const planets = PLANETS.map((def, i) => ({
    ...def,
    angle: (i / PLANETS.length) * Math.PI * 2 + rand() * 0.9,
    x: 0,
    y: 0,
    charted: false,
    harvested: false,
    scanFlash: 0,
  }));

  // The station circles close to the star.
  const station = {
    ...STATION,
    angle: Math.PI * 0.75,
    x: 0,
    y: 0,
  };

  // Asteroids drift slowly around the belt.
  const asteroids = [];
  for (let i = 0; i < ASTEROID_BELT.count; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = ASTEROID_BELT.innerRadius + rand() * (ASTEROID_BELT.outerRadius - ASTEROID_BELT.innerRadius);
    asteroids.push({
      angle,
      radius,
      size: ASTEROID_BELT.minSize + rand() * (ASTEROID_BELT.maxSize - ASTEROID_BELT.minSize),
      spin: (rand() - 0.5) * 1.2,
      rotation: rand() * Math.PI * 2,
      orbitSpeed: 0.008 + rand() * 0.006,
      x: 0,
      y: 0,
      seed: rand() * 100,
    });
  }

  const world = { seed, stars, planets, station, asteroids, time: 0 };
  updateWorld(world, 0);
  return world;
}

// Advance orbits and drift by dt seconds.
export function updateWorld(world, dt) {
  world.time += dt;
  for (const p of world.planets) {
    p.angle += p.orbitSpeed * dt;
    p.x = Math.cos(p.angle) * p.orbitRadius;
    p.y = Math.sin(p.angle) * p.orbitRadius;
    if (p.scanFlash > 0) p.scanFlash = Math.max(0, p.scanFlash - dt);
  }
  world.station.angle += world.station.orbitSpeed * dt;
  world.station.x = Math.cos(world.station.angle) * world.station.orbitRadius;
  world.station.y = Math.sin(world.station.angle) * world.station.orbitRadius;
  for (const a of world.asteroids) {
    a.angle += a.orbitSpeed * dt;
    a.rotation += a.spin * dt;
    a.x = Math.cos(a.angle) * a.radius;
    a.y = Math.sin(a.angle) * a.radius;
  }
}

export function planetById(world, id) {
  return world.planets.find((p) => p.id === id);
}

export function chartedCount(world) {
  return world.planets.filter((p) => p.charted).length;
}

export function allCharted(world) {
  return world.planets.every((p) => p.charted);
}

// Gravity from the star and every planet, as an acceleration vector.
export function gravityAt(world, x, y) {
  let ax = 0;
  let ay = 0;
  const bodies = [{ x: 0, y: 0, mass: STAR.mass }, ...world.planets.map((p) => ({ x: p.x, y: p.y, mass: p.mass }))];
  for (const b of bodies) {
    const dx = b.x - x;
    const dy = b.y - y;
    const distSq = dx * dx + dy * dy;
    const dist = Math.sqrt(distSq);
    if (dist < 1) continue;
    // Softened so the ship never gets slingshotted to infinity at close range.
    const pull = b.mass / (distSq + 9000);
    ax += (dx / dist) * pull;
    ay += (dy / dist) * pull;
  }
  return { ax, ay };
}
