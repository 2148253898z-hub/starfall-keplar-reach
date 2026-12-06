// STARFALL — The Keplar Reach. Every tuning number and colour in one place.
// The galaxy is a fixed logical area; the renderer scales the camera to the window,
// so no rule below depends on the screen size.

export const GALAXY = { width: 5200, height: 5200 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 300, // acceleration, units / s^2
  maxSpeed: 360,
  drag: 0.25, // gentle velocity damping per second
  brake: 420, // deceleration while Space is held
  fuelCapacity: 100,
  fuelBurn: 2.2, // fuel per second while thrusting
  hullMax: 100,
  scanRange: 170, // distance from a planet's centre at which scanning works
  scanTime: 1.4, // seconds of scanning to survey a world
  dockRange: 190, // distance from Haven Relay at which docking works
  invulnerable: 1.0, // seconds of grace after a collision
};

export const SCORE = {
  survey: 120, // credits per surveyed world
  relic: 250, // credits per recovered relic
  anomaly: 80, // credits per scanned anomaly
  pickup: 25, // credits per salvage pickup
  surveyPoints: 100, // score per surveyed world
  relicPoints: 200, // score per relic
  winBonus: 500, // score bonus for completing the Reach
};

export const STATION = { refuelCost: 40, repairCost: 60, emergencyFuel: 25, emergencyCost: 50 };

/** The nine worlds of the Keplar Reach, in orbit order out from Keplar Prime. */
export const PLANETS = [
  { name: 'Virelia', kind: 'Jungle World', color: '#4ade80', radius: 46, orbit: 520, relic: 'Seed of Virelia', blurb: 'a jungle biosphere humming with bioluminescent spores' },
  { name: 'Cinder-9', kind: 'Volcanic World', color: '#f97316', radius: 38, orbit: 830, relic: null, blurb: 'rivers of lava under a sulphur sky' },
  { name: 'Thalassa', kind: 'Ocean World', color: '#38bdf8', radius: 52, orbit: 1120, relic: 'Tide Pearl of Thalassa', blurb: 'one endless ocean, and something singing below it' },
  { name: 'Korgath', kind: 'Desert World', color: '#eab308', radius: 42, orbit: 1420, relic: null, blurb: 'dune seas hiding a buried machine-city' },
  { name: 'Nyx', kind: 'Ice World', color: '#a5f3fc', radius: 40, orbit: 1720, relic: 'Frost Heart of Nyx', blurb: 'glaciers that keep a frozen starship in their grip' },
  { name: 'Aurelia', kind: 'Gas Giant', color: '#fbbf24', radius: 74, orbit: 2050, relic: null, blurb: 'banded storms wider than whole moons' },
  { name: 'Brume', kind: 'Toxic World', color: '#a78bfa', radius: 36, orbit: 2320, relic: null, blurb: 'violet clouds that eat unshielded hulls' },
  { name: 'Ossuary', kind: 'Dead World', color: '#94a3b8', radius: 44, orbit: 2580, relic: 'Bone Key of Ossuary', blurb: 'a silent graveyard of a vanished fleet' },
  { name: 'Verdant', kind: 'Garden World', color: '#34d399', radius: 50, orbit: 2860, relic: 'Verdant Bloom', blurb: 'meadows, rivers, and ruins that welcome you home' },
];

export const ANOMALIES = [
  { name: 'Whisper Signal', blurb: 'a repeating prime-number broadcast from deep space' },
  { name: 'Derelict Ark', blurb: 'a generation ship, dark for three centuries, holds intact' },
  { name: 'Quantum Bloom', blurb: 'a flower of bent light that should not exist' },
];

export const PALETTE = {
  backdrop: '#04060f',
  star: '#ffd166',
  ship: '#7dd3fc',
  shipAccent: '#f472b6',
  waypoint: '#facc15',
  station: '#e2e8f0',
  text: '#eef2ff',
  muted: '#94a3b8',
  panel: 'rgba(8, 14, 32, 0.78)',
  panelBorder: 'rgba(148, 163, 184, 0.35)',
  fuel: '#4ade80',
  hull: '#38bdf8',
  danger: '#f87171',
  gold: '#facc15',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starfall-keplar.best';
