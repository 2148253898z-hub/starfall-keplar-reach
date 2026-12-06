// STARFALL — the galaxy and its rules. Pure logic: no DOM, no audio, no canvas.
// A Node test can import this file and play a whole game through step().
import { ANOMALIES, GALAXY, PLANETS, SCORE, SHIP, STATION } from './config.js';
import { createRandom, range, rangeInt } from './random.js';

export const STATUS = { PLAYING: 'playing', WON: 'won', LOST: 'lost' };
export const EVENT_SURVEYED = 1;
export const EVENT_RELIC = 2;
export const EVENT_DAMAGE = 4;
export const EVENT_PICKUP = 8;
export const EVENT_DOCKED = 16;
export const EVENT_OVER = 32;
export const EVENT_LOG = 64;

const TWO_PI = Math.PI * 2;
const BELTS = [
  { radius: 980, count: 26 },
  { radius: 2180, count: 34 },
];

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Build a fresh galaxy from a seed. Planets orbit Keplar Prime at the centre; the
 * station, anomalies, asteroid belts, nebulae and salvage pickups are placed by the
 * same seeded stream, so one seed always builds the same Reach.
 */
export function buildGalaxy(seed) {
  const random = createRandom(seed);
  const cx = GALAXY.width / 2;
  const cy = GALAXY.height / 2;
  const planets = PLANETS.map((def, index) => {
    const angle = random() * TWO_PI;
    const speed = (index % 2 === 0 ? 1 : -1) * range(random, 0.014, 0.03);
    return {
      ...def,
      angle,
      speed,
      x: cx + Math.cos(angle) * def.orbit,
      y: cy + Math.sin(angle) * def.orbit,
      surveyed: false,
      relicTaken: false,
      ring: def.name === 'Aurelia' || def.name === 'Nyx',
    };
  });
  const stationAngle = random() * TWO_PI;
  const station = {
    name: 'Haven Relay',
    x: cx + Math.cos(stationAngle) * 640,
    y: cy + Math.sin(stationAngle) * 640,
    angle: 0,
  };
  const anomalies = ANOMALIES.map((def) => {
    const angle = random() * TWO_PI;
    const radius = range(random, 700, 2700);
    return {
      ...def,
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
      scanned: false,
      pulse: random() * TWO_PI,
    };
  });
  const asteroids = [];
  for (const belt of BELTS) {
    for (let i = 0; i < belt.count; i += 1) {
      const angle = random() * TWO_PI;
      const radius = belt.radius + range(random, -90, 90);
      const size = range(random, 10, 26);
      asteroids.push({
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
        size,
        angle: random() * TWO_PI,
        spin: range(random, -0.4, 0.4),
        orbit: radius,
        orbitAngle: angle,
        orbitSpeed: range(random, 0.008, 0.02) * (random() < 0.5 ? 1 : -1),
      });
    }
  }
  const pickups = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = random() * TWO_PI;
    const radius = range(random, 600, 2800);
    pickups.push({
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
      kind: i < 5 ? 'fuel' : 'repair',
      taken: false,
      bob: random() * TWO_PI,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: range(random, 300, GALAXY.width - 300),
      y: range(random, 300, GALAXY.height - 300),
      radius: range(random, 260, 480),
      hue: rangeInt(random, 0, 2),
      drift: range(random, -4, 4),
    });
  }
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: random() * GALAXY.width,
      y: random() * GALAXY.height,
      size: range(random, 0.6, 2.2),
      twinkle: random() * TWO_PI,
      layer: rangeInt(random, 0, 2),
    });
  }
  return { seed, cx, cy, planets, station, anomalies, asteroids, pickups, nebulae, stars };
}

/** A fresh run: the ship starts docked beside Haven Relay, tanks full, log open. */
export function newState(galaxy) {
  const ship = {
    x: galaxy.station.x + 120,
    y: galaxy.station.y + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelCapacity,
    hull: SHIP.hullMax,
    invulnerable: 0,
    thrusting: false,
  };
  return {
    galaxy,
    ship,
    credits: 0,
    score: 0,
    surveyed: 0,
    relics: 0,
    relicsTotal: PLANETS.filter((p) => p.relic).length,
    time: 0,
    status: STATUS.PLAYING,
    endReason: '',
    scanTarget: null, // { kind: 'planet'|'anomaly', ref } while a scan is in progress
    scanProgress: 0,
    waypoint: null, // { x, y } set by a mouse click; autopilot steers to it
    log: [
      { time: 0, text: 'Launched from Haven Relay. Chart all 9 worlds, recover the 5 relics.' },
      { time: 0, text: 'Fly with WASD or arrows. Click space to set a waypoint. Press E near a world to survey it.' },
    ],
    toasts: [],
    flare: 0, // solar flare timer: Keplar Prime flares, and the Reach feels it
    flareTimer: range(createRandom(galaxy.seed + 77), 55, 80),
    shake: 0,
  };
}

/** Append a line to the discovery log (newest last, capped). */
export function addLog(state, text) {
  state.log.push({ time: state.time, text });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

/** A short centred message that fades after a few seconds. */
function toast(state, text) {
  state.toasts.push({ text, left: 3.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function surveyedCount(galaxy) {
  return galaxy.planets.filter((p) => p.surveyed).length;
}

function relicCount(galaxy) {
  return galaxy.planets.filter((p) => p.relicTaken).length;
}

function finishWin(state) {
  state.status = STATUS.WON;
  state.endReason = 'The Aurora Gate opens. The Reach is yours, Captain.';
  state.score += SCORE.winBonus;
  addLog(state, 'All 9 worlds charted and all 5 relics recovered — the Aurora Gate opens.');
  toast(state, 'THE AURORA GATE OPENS');
}

function finishLost(state, reason) {
  state.status = STATUS.LOST;
  state.endReason = reason;
  addLog(state, reason);
}

/**
 * One fixed step of the simulation.
 * input: { tx, ty } thrust direction (unit-ish vector, 0 when idle), brake, scan,
 * dock — the keyboard, the mouse autopilot and the screenshot autopilot all speak
 * this one shape. Returns an event bitmask (see EVENT_* above).
 */
export function step(state, dt, input) {
  if (state.status !== STATUS.PLAYING) return 0;
  const { galaxy, ship } = state;
  let events = 0;
  state.time += dt;

  // Orbit the planets, drift the asteroids, breathe the anomalies.
  for (const planet of galaxy.planets) {
    planet.angle += planet.speed * dt;
    planet.x = galaxy.cx + Math.cos(planet.angle) * planet.orbit;
    planet.y = galaxy.cy + Math.sin(planet.angle) * planet.orbit;
  }
  for (const rock of galaxy.asteroids) {
    rock.orbitAngle += rock.orbitSpeed * dt;
    rock.x = galaxy.cx + Math.cos(rock.orbitAngle) * rock.orbit;
    rock.y = galaxy.cy + Math.sin(rock.orbitAngle) * rock.orbit;
    rock.angle += rock.spin * dt;
  }
  for (const anomaly of galaxy.anomalies) anomaly.pulse += dt * 2;
  for (const pickup of galaxy.pickups) pickup.bob += dt * 2;
  for (const nebula of galaxy.nebulae) {
    nebula.x += nebula.drift * dt;
    if (nebula.x < 150) nebula.x = GALAXY.width - 150;
    if (nebula.x > GALAXY.width - 150) nebula.x = 150;
  }
  galaxy.station.angle += dt * 0.25;

  // Keplar Prime flares on a slow cycle: a warning, then hull strain out in the open.
  state.flareTimer -= dt;
  if (state.flareTimer <= 0) {
    state.flare = 6;
    state.flareTimer = range(createRandom((galaxy.seed + Math.floor(state.time)) | 0), 70, 110);
    addLog(state, 'SOLAR FLARE — Keplar Prime is flaring. Hull strain rising.');
    toast(state, 'SOLAR FLARE');
  }
  if (state.flare > 0) {
    state.flare -= dt;
    const dStar = dist(ship.x, ship.y, galaxy.cx, galaxy.cy);
    if (dStar > 700) {
      ship.hull -= 1.6 * dt;
      if (ship.hull <= 0) {
        ship.hull = 0;
        finishLost(state, 'Hull torn apart by the solar flare. The Reach keeps its dead.');
        return events | EVENT_OVER;
      }
    }
  }

  // Steering: thrust, brake, and the autopilot waypoint.
  let tx = input.tx || 0;
  let ty = input.ty || 0;
  if (state.waypoint) {
    const dx = state.waypoint.x - ship.x;
    const dy = state.waypoint.y - ship.y;
    const d = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (d < 40) {
      state.waypoint = null;
    } else if (speed > 200 && d < 260) {
      tx = -ship.vx / Math.max(speed, 1);
      ty = -ship.vy / Math.max(speed, 1);
    } else {
      tx = dx / d;
      ty = dy / d;
    }
  }
  const thrusting = (tx !== 0 || ty !== 0) && ship.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    const len = Math.hypot(tx, ty) || 1;
    ship.vx += (tx / len) * SHIP.thrust * dt;
    ship.vy += (ty / len) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.angle = Math.atan2(ty, tx);
  }
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 0) {
      const drop = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * drop;
      ship.vy -= (ship.vy / speed) * drop;
    }
  }
  // Gentle drag and the speed cap.
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has an edge: bounce softly off it.
  if (ship.x < 60) { ship.x = 60; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > GALAXY.width - 60) { ship.x = GALAXY.width - 60; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > GALAXY.height - 60) { ship.y = GALAXY.height - 60; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  if (state.shake > 0) state.shake -= dt;

  // Stranded: out of fuel, adrift, nowhere near Haven Relay.
  if (ship.fuel <= 0 && speed < 6) {
    const dStation = dist(ship.x, ship.y, galaxy.station.x, galaxy.station.y);
    if (dStation < SHIP.dockRange + 120) {
      ship.fuel = STATION.emergencyFuel;
      state.credits = Math.max(0, state.credits - STATION.emergencyCost);
      addLog(state, `Emergency tow to Haven Relay — ${STATION.emergencyCost} credits, ${STATION.emergencyFuel} fuel. Never again.`);
      toast(state, 'EMERGENCY TOW');
    } else {
      finishLost(state, 'Out of fuel, adrift between the stars. The Reach keeps its dead.');
      return events | EVENT_OVER;
    }
  }

  // Collisions: asteroids hurt, planets bounce, the station is solid.
  for (const rock of galaxy.asteroids) {
    if (dist(ship.x, ship.y, rock.x, rock.y) < rock.size + SHIP.radius - 2) {
      if (ship.invulnerable <= 0) {
        ship.hull -= 8;
        ship.invulnerable = SHIP.invulnerable;
        state.shake = 0.5;
        const push = 160;
        const a = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(a) * push;
        ship.vy += Math.sin(a) * push;
        addLog(state, `Asteroid strike — hull ${Math.max(0, Math.round(ship.hull))}%.`);
        events |= EVENT_DAMAGE;
        if (ship.hull <= 0) {
          ship.hull = 0;
          finishLost(state, 'Hull breached by an asteroid. The Reach keeps its dead.');
          return events | EVENT_OVER;
        }
      }
    }
  }
  for (const planet of galaxy.planets) {
    const d = dist(ship.x, ship.y, planet.x, planet.y);
    if (d < planet.radius + SHIP.radius) {
      const a = Math.atan2(ship.y - planet.y, ship.x - planet.x);
      ship.x = planet.x + Math.cos(a) * (planet.radius + SHIP.radius);
      ship.y = planet.y + Math.sin(a) * (planet.radius + SHIP.radius);
      ship.vx = Math.cos(a) * Math.abs(ship.vx) * 0.4 + ship.vx * 0.2;
      ship.vy = Math.sin(a) * Math.abs(ship.vy) * 0.4 + ship.vy * 0.2;
      if (ship.invulnerable <= 0) {
        ship.hull -= 4;
        ship.invulnerable = SHIP.invulnerable;
        state.shake = 0.4;
        events |= EVENT_DAMAGE;
        if (ship.hull <= 0) {
          ship.hull = 0;
          finishLost(state, `Crashed into ${planet.name}. The Reach keeps its dead.`);
          return events | EVENT_OVER;
        }
      }
    }
  }

  // Salvage pickups: fuel cells and repair kits floating in the dark.
  for (const pickup of galaxy.pickups) {
    if (pickup.taken) continue;
    if (dist(ship.x, ship.y, pickup.x, pickup.y) < 42) {
      pickup.taken = true;
      if (pickup.kind === 'fuel') {
        ship.fuel = Math.min(SHIP.fuelCapacity, ship.fuel + 35);
        addLog(state, 'Salvaged a fuel cell — +35 fuel.');
      } else {
        ship.hull = Math.min(SHIP.hullMax, ship.hull + 30);
        addLog(state, 'Salvaged a repair kit — +30 hull.');
      }
      state.credits += SCORE.pickup;
      state.score += SCORE.pickup;
      toast(state, pickup.kind === 'fuel' ? '+35 FUEL' : '+30 HULL');
      events |= EVENT_PICKUP | EVENT_LOG;
    }
  }

  // Scanning: hold E (or the autopilot's scan) near a world or an anomaly.
  let target = null;
  if (input.scan) {
    for (const planet of galaxy.planets) {
      if (!planet.surveyed && dist(ship.x, ship.y, planet.x, planet.y) < planet.radius + SHIP.scanRange) {
        target = { kind: 'planet', ref: planet };
        break;
      }
    }
    if (!target) {
      for (const anomaly of galaxy.anomalies) {
        if (!anomaly.scanned && dist(ship.x, ship.y, anomaly.x, anomaly.y) < SHIP.scanRange) {
          target = { kind: 'anomaly', ref: anomaly };
          break;
        }
      }
    }
  }
  if (target) {
    if (!state.scanTarget || state.scanTarget.kind !== target.kind || state.scanTarget.ref !== target.ref) {
      state.scanTarget = target;
      state.scanProgress = 0;
    }
    state.scanProgress += dt / SHIP.scanTime;
    if (state.scanProgress >= 1) {
      state.scanProgress = 0;
      state.scanTarget = null;
      if (target.kind === 'planet') {
        const planet = target.ref;
        planet.surveyed = true;
        state.surveyed = surveyedCount(galaxy);
        state.credits += SCORE.survey;
        state.score += SCORE.surveyPoints;
        addLog(state, `Surveyed ${planet.name} — ${planet.kind}, ${planet.blurb}.`);
        events |= EVENT_SURVEYED | EVENT_LOG;
        if (planet.relic) {
          planet.relicTaken = true;
          state.relics = relicCount(galaxy);
          state.credits += SCORE.relic;
          state.score += SCORE.relicPoints;
          addLog(state, `RELIC RECOVERED — ${planet.relic} (${state.relics}/${state.relicsTotal}).`);
          toast(state, `RELIC: ${planet.relic.toUpperCase()}`);
          events |= EVENT_RELIC;
        } else {
          toast(state, `${planet.name.toUpperCase()} CHARTED`);
        }
      } else {
        const anomaly = target.ref;
        anomaly.scanned = true;
        state.credits += SCORE.anomaly;
        state.score += SCORE.anomaly;
        addLog(state, `Anomaly logged — ${anomaly.name}: ${anomaly.blurb}.`);
        toast(state, `${anomaly.name.toUpperCase()} LOGGED`);
        events |= EVENT_SURVEYED | EVENT_LOG;
      }
      if (state.surveyed === PLANETS.length && state.relics === state.relicsTotal) {
        finishWin(state);
        return events | EVENT_OVER;
      }
    }
  } else {
    state.scanTarget = null;
    state.scanProgress = 0;
  }

  // Docking: press E near Haven Relay to refuel and repair, for credits.
  if (input.dock) {
    const dStation = dist(ship.x, ship.y, galaxy.station.x, galaxy.station.y);
    if (dStation < SHIP.dockRange) {
      const fuelNeed = SHIP.fuelCapacity - ship.fuel;
      const hullNeed = SHIP.hullMax - ship.hull;
      const cost = Math.round((fuelNeed / SHIP.fuelCapacity) * STATION.refuelCost + (hullNeed / SHIP.hullMax) * STATION.repairCost);
      if (fuelNeed > 1 || hullNeed > 1) {
        const paid = Math.min(cost, state.credits);
        state.credits -= paid;
        ship.fuel = SHIP.fuelCapacity;
        ship.hull = SHIP.hullMax;
        addLog(state, `Docked at Haven Relay — refuelled and repaired for ${paid} credits.`);
        toast(state, 'DOCKED — SHIP RESTORED');
        events |= EVENT_DOCKED | EVENT_LOG;
      } else {
        toast(state, 'SHIP ALREADY AT FULL STRENGTH');
      }
    }
  }

  for (const t of state.toasts) t.left -= dt;
  state.toasts = state.toasts.filter((t) => t.left > 0);
  return events;
}

/** How much of the Reach is charted, 0 to 1. */
export function surveyFraction(state) {
  return state.surveyed / PLANETS.length;
}
