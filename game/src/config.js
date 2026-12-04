// config.js — every tunable number and the Halcyon Reach system definition.
// One job: hold the game's constants so balance lives in one place.

export const CONFIG = {
  // Canvas (internal resolution; CSS scales it to the window).
  canvasWidth: 1280,
  canvasHeight: 800,

  // Mission clock: the survey window, in seconds.
  missionSeconds: 480,

  // Ship.
  shipThrust: 260,          // px/s^2 while the main engine burns
  shipTurnRate: 3.4,        // rad/s
  shipRadius: 14,
  fuelMax: 100,
  fuelBurnPerSecond: 3.2,   // thrust burn
  fuelScanCost: 1.5,
  hullMax: 100,
  asteroidDamage: 12,
  starHeatRadius: 260,      // inside this, the hull cooks
  starHeatDamage: 6,        // per second inside the heat radius

  // Scan.
  scanRadius: 720,
  scanCooldown: 3,          // seconds
  scanPulseSpeed: 900,      // px/s the ring expands

  // Harvest (docking) channel.
  harvestRange: 46,         // extra px beyond a planet's radius
  harvestMaxSpeed: 70,      // must be drifting slower than this
  harvestSeconds: 2.5,

  // Camera.
  zoomMin: 0.35,
  zoomMax: 1.6,
  zoomDefault: 0.85,

  // Win condition.
  winDataNeeded: 0,         // charting all worlds + returning home is the win
};

// The star at the heart of the system.
export const STAR = {
  name: 'Solace',
  radius: 150,
  mass: 260000,             // gravity pull strength
  color: '#ffb347',
  coreColor: '#fff3b0',
};

// Beacon Station — home. Dock here to refuel, repair and (once all worlds are
// charted) complete the survey.
export const STATION = {
  name: 'Beacon Station',
  orbitRadius: 560,
  orbitSpeed: 0.055,
  radius: 26,
  color: '#7dd7ff',
};

// The five worlds of the Halcyon Reach. Each has one harvestable resource and
// one discovery that lands in the log when first scanned.
export const PLANETS = [
  {
    id: 'cindral',
    name: 'Cindral',
    kind: 'Volcanic world',
    orbitRadius: 980,
    orbitSpeed: 0.045,
    radius: 62,
    mass: 52000,
    color: '#e2583e',
    darkColor: '#7a2418',
    detailColor: '#ffb347',
    resource: 'fuel',
    resourceLabel: 'Geothermal fuel',
    harvestYield: 45,
    discovery: 'Magma vents bleed heat into the dark — raw fuel, free for the taking.',
    hint: 'Harvest fuel here when your tanks run low.',
  },
  {
    id: 'mirelle',
    name: 'Mirelle',
    kind: 'Ocean world',
    orbitRadius: 1480,
    orbitSpeed: 0.033,
    radius: 78,
    mass: 70000,
    color: '#2e86de',
    darkColor: '#123a6b',
    detailColor: '#7fe3ff',
    resource: 'data',
    resourceLabel: 'Signal archive',
    harvestYield: 30,
    discovery: 'A repeating signal rises from the deep — not natural, not noise. Something is singing under the ice shelf.',
    hint: 'Scan the signal, then harvest the archive.',
  },
  {
    id: 'thessa',
    name: 'Thessa',
    kind: 'Ice world',
    orbitRadius: 2120,
    orbitSpeed: 0.024,
    radius: 70,
    mass: 60000,
    color: '#bfe9ff',
    darkColor: '#5d89a8',
    detailColor: '#ffffff',
    resource: 'ore',
    resourceLabel: 'Cryo-crystal ore',
    harvestYield: 25,
    discovery: 'Crystals grow in perfect lattices across the frozen plains — ore worth a fortune back home.',
    hint: 'Slow down close in to mine the crystals.',
  },
  {
    id: 'vorrak',
    name: 'Vorrak',
    kind: 'Ringed gas giant',
    orbitRadius: 2920,
    orbitSpeed: 0.017,
    radius: 118,
    mass: 150000,
    color: '#c98f4e',
    darkColor: '#6e4a22',
    detailColor: '#f4d9a0',
    resource: 'data',
    resourceLabel: 'Derelict station',
    harvestYield: 40,
    discovery: 'A derelict station drifts in the rings, its beacon still blinking. No crew. No log. Just a door left open.',
    hint: 'The derelict holds a fat archive — if you dare dock.',
  },
  {
    id: 'durn',
    name: 'Durn',
    kind: 'Ruined rock',
    orbitRadius: 3720,
    orbitSpeed: 0.012,
    radius: 56,
    mass: 42000,
    color: '#8d7b68',
    darkColor: '#4a3f34',
    detailColor: '#d8c9a3',
    resource: 'ore',
    resourceLabel: 'Relic alloy',
    harvestYield: 30,
    discovery: 'Ruins older than any chart — walls that hum when the sun hits them. The alloy alone is worth the trip.',
    hint: 'The far world rewards the pilot who goes the distance.',
  },
];

// The asteroid belt drifts between Mirelle and Thessa.
export const ASTEROID_BELT = {
  innerRadius: 1740,
  outerRadius: 1980,
  count: 46,
  minSize: 9,
  maxSize: 26,
};

// Flavor lines for the discovery log.
export const FLAVOR = {
  launch: 'Kestrel away from Beacon Station. Survey window open — chart all five worlds, then come home.',
  stranded: 'Tanks dry. The Kestrel drifts, cold and quiet, among the stars she came to chart.',
  hullLost: 'Hull integrity zero. The Kestrel breaks apart over the Reach.',
  timeUp: 'Survey window closed. Beacon Station recalls the Kestrel — the Reach keeps its secrets.',
  victory: 'All five worlds charted. The Kestrel comes home, holds full of wonders.',
};
