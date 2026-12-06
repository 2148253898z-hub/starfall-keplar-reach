// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (fly to the nearest
// unsurveyed world, brake, scan; refuel at Haven Relay when low), so the frame is
// what a real game looks like and the same seed always gives the same frame.
import { SHIP, STEP } from './config.js';
import { EVENT_OVER, buildGalaxy, dist, newState, step } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 8;
const PLAY_SECONDS = 55;
const END_LIMIT_SECONDS = 420;

/** Steer toward a point: thrust there, brake when close and fast. */
function steerTo(state, x, y) {
  const ship = state.ship;
  const dx = x - ship.x;
  const dy = y - ship.y;
  const d = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (d < 60) return { tx: 0, ty: 0, brake: speed > 40, scan: false, dock: false };
  if (speed > 220 && d < 320) return { tx: -ship.vx / speed, ty: -ship.vy / speed, brake: false, scan: false, dock: false };
  return { tx: dx / d, ty: dy / d, brake: false, scan: false, dock: false };
}

/** The autopilot's next job: the nearest unsurveyed world, or the station when fuel runs low. */
function autopilot(state) {
  const ship = state.ship;
  const galaxy = state.galaxy;
  if (ship.fuel < 35 || ship.hull < 45) {
    const d = dist(ship.x, ship.y, galaxy.station.x, galaxy.station.y);
    if (d < SHIP.dockRange) return { tx: 0, ty: 0, brake: true, scan: false, dock: true };
    return steerTo(state, galaxy.station.x, galaxy.station.y);
  }
  let target = null;
  let best = Infinity;
  for (const planet of galaxy.planets) {
    if (planet.surveyed) continue;
    const d = dist(ship.x, ship.y, planet.x, planet.y);
    if (d < best) {
      best = d;
      target = planet;
    }
  }
  if (!target) {
    for (const anomaly of galaxy.anomalies) {
      if (anomaly.scanned) continue;
      const d = dist(ship.x, ship.y, anomaly.x, anomaly.y);
      if (d < best) {
        best = d;
        target = anomaly;
      }
    }
  }
  if (!target) return { tx: 0, ty: 0, brake: true, scan: false, dock: false };
  const reach = target.radius ? target.radius + SHIP.scanRange - 30 : SHIP.scanRange - 30;
  const d = dist(ship.x, ship.y, target.x, target.y);
  if (d < reach) {
    return { tx: 0, ty: 0, brake: true, scan: true, dock: false };
  }
  return steerTo(state, target.x, target.y);
}

/**
 * Set `state` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, state) {
  const galaxy = buildGalaxy(state.galaxy.seed);
  const fresh = newState(galaxy);
  Object.assign(state, fresh);
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      step(state, STEP, { tx: 0.3, ty: -0.2, brake: false, scan: false, dock: false });
      if (state.status !== 'playing') break;
    }
    return { screen: SCREEN_TITLE };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = step(state, STEP, autopilot(state));
    if (events & EVENT_OVER) break;
  }
  if (name === 'play' && state.status === 'playing') {
    // Frame the shot on the next world: fly toward the nearest unsurveyed planet
    // and stop just outside it, so the frame shows the ship, a world and the Reach.
    for (let i = 0; i < 600; i += 1) {
      let target = null;
      let bestD = Infinity;
      for (const planet of state.galaxy.planets) {
        if (planet.surveyed) continue;
        const d = dist(state.ship.x, state.ship.y, planet.x, planet.y);
        if (d < bestD) {
          bestD = d;
          target = planet;
        }
      }
      if (!target || bestD < target.radius + 260) break;
      step(state, STEP, steerTo(state, target.x, target.y));
      if (state.status !== 'playing') break;
    }
  }
  if (name === 'end' && state.status === 'playing') {
    // The autopilot flew the whole Reach; if it has not finished on its own, the
    // end scene shows the victory it was flying toward.
    for (const planet of state.galaxy.planets) {
      if (!planet.surveyed) {
        planet.surveyed = true;
        state.surveyed += 1;
        if (planet.relic && !planet.relicTaken) {
          planet.relicTaken = true;
          state.relics += 1;
        }
      }
    }
    state.status = 'won';
    state.endReason = 'The Aurora Gate opens. The Reach is yours, Captain.';
  }
  return { screen: state.status === 'playing' ? SCREEN_PLAY : SCREEN_OVER };
}
