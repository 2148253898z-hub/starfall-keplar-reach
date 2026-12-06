// STARFALL — The Keplar Reach. Boot, fixed-step loop, screens and wiring.
// ?seed=N fixes the galaxy. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { buildGalaxy, newState, step, EVENT_DAMAGE, EVENT_DOCKED, EVENT_OVER, EVENT_PICKUP, EVENT_RELIC, EVENT_SURVEYED } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { cameraFor, render, screenToWorld, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const audio = createAudio();
const input = createInput(canvas);
let state = newState(buildGalaxy(seed));
let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number(window.localStorage.getItem(BEST_KEY) || '0') || 0;
} catch {
  best = 0;
}
let paused = false;
let lastScanTick = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function saveBest() {
  if (state.score > best) {
    best = state.score;
    try {
      window.localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // Best score is a nicety, never a failure.
    }
  }
}

function describe() {
  return `STARFALL: ${screen}. Score ${state.score}. Survey ${state.surveyed}/9, relics ${state.relics}/${state.relicsTotal}, fuel ${Math.round(state.ship.fuel)}%, hull ${Math.round(state.ship.hull)}%. ${state.status === 'won' ? 'Victory. ' : ''}${state.status === 'lost' ? 'Game over. ' : ''}${state.log[state.log.length - 1]?.text ?? ''}`;
}

function frame(timeSeconds) {
  // Edge-triggered actions first.
  if (input.mutePressed) {
    input.mutePressed = false;
    audio.setMuted(!audio.isMuted());
  }
  if (input.restartPressed) {
    input.restartPressed = false;
    state = newState(buildGalaxy(seed));
    screen = SCREEN_PLAY;
    paused = false;
  }
  if (input.pausePressed) {
    input.pausePressed = false;
    if (screen === SCREEN_PLAY) {
      paused = !paused;
      screen = paused ? SCREEN_PAUSED : SCREEN_PLAY;
    }
  }
  if (screen === SCREEN_TITLE && (input.startPressed || input.clickWorld)) {
    input.startPressed = false;
    input.clickWorld = null;
    audio.unlock();
    screen = SCREEN_PLAY;
  }
  if (screen === SCREEN_OVER && input.startPressed) {
    input.startPressed = false;
    state = newState(buildGalaxy(seed));
    screen = SCREEN_PLAY;
  }

  // Mouse click: a waypoint in galaxy coordinates.
  if (input.clickWorld && screen === SCREEN_PLAY) {
    const camera = cameraFor(state, window.innerWidth, window.innerHeight);
    const world = screenToWorld(camera, input.clickWorld.x, input.clickWorld.y);
    state.waypoint = world;
    input.clickWorld = null;
  } else if (input.clickWorld) {
    input.clickWorld = null;
  }

  if (screen === SCREEN_PLAY && !paused) {
    const events = step(state, STEP, {
      tx: input.tx,
      ty: input.ty,
      brake: input.brake,
      scan: input.scan,
      dock: input.dockPressed,
    });
    input.dockPressed = false;
    audio.setThrust(state.ship.thrusting);
    if (state.scanTarget && timeSeconds - lastScanTick > 0.25) {
      lastScanTick = timeSeconds;
      audio.scanTick();
    }
    if (events & EVENT_SURVEYED) audio.surveyed();
    if (events & EVENT_RELIC) audio.relic();
    if (events & EVENT_DAMAGE) audio.damage();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_DOCKED) audio.dock();
    if (events & EVENT_OVER) {
      saveBest();
      screen = SCREEN_OVER;
      if (state.status === 'won') audio.win();
      else audio.lose();
    }
  } else {
    input.dockPressed = false;
    audio.setThrust(false);
  }

  render(ctx, state, screen, window.innerWidth, window.innerHeight, timeSeconds, best, audio.isMuted());
  statusEl.textContent = describe();
}

// Screenshot mode: stage the scene, paint it, signal readiness, and keep painting
// (a resize clears the canvas, so a still frame would go black under a screenshot).
if (shot) {
  try {
    const staged = stageShot(shot, state);
    screen = staged.screen;
    if (screen === SCREEN_OVER) saveBest();
    render(ctx, state, screen, window.innerWidth, window.innerHeight, 12, best, false);
    render(ctx, state, screen, window.innerWidth, window.innerHeight, 12, best, false);
    statusEl.textContent = describe();
    window.__shotReady = true;
    const paint = (now) => {
      render(ctx, state, screen, window.innerWidth, window.innerHeight, 12 + now / 1000, best, false);
      window.requestAnimationFrame(paint);
    };
    window.requestAnimationFrame(paint);
  } catch (err) {
    window.__shotError = String(err && err.message ? err.message : err);
    statusEl.textContent = 'SHOT ERROR: ' + window.__shotError;
  }
} else {
  let last = performance.now();
  let accumulator = 0;
  const loop = (now) => {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= STEP && guard < 8) {
      frame(now / 1000);
      accumulator -= STEP;
      guard += 1;
    }
    if (guard >= 8) accumulator = 0;
    window.requestAnimationFrame(loop);
  };
  // Paint once immediately so the title screen is there before the first tick.
  frame(0);
  window.requestAnimationFrame(loop);
}
