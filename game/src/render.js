// STARFALL — everything the player sees, drawn on one canvas. Screen-space HUD
// (resources, log, minimap, toasts) sits over a camera that follows the ship through
// the galaxy. No assets: every shape is drawn with canvas paths.
import { GALAXY, PALETTE, SHIP } from './config.js';
import { surveyFraction } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const NEBULA_COLORS = ['rgba(124, 58, 237, 0.10)', 'rgba(14, 165, 233, 0.10)', 'rgba(244, 114, 182, 0.09)'];

/** The camera: centred on the ship, clamped to the galaxy's edge. */
export function cameraFor(state, width, height) {
  const ship = state.ship;
  const shake = state.shake > 0 ? 5 : 0;
  const x = Math.max(width / 2, Math.min(GALAXY.width - width / 2, ship.x + (Math.random() - 0.5) * shake));
  const y = Math.max(height / 2, Math.min(GALAXY.height - height / 2, ship.y + (Math.random() - 0.5) * shake));
  return { x, y, width, height };
}

/** Convert a screen point to galaxy coordinates through the camera. */
export function screenToWorld(camera, sx, sy) {
  return { x: sx + camera.x - camera.width / 2, y: sy + camera.y - camera.height / 2 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, fraction, color, label, text) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  const inner = Math.max(0, Math.min(1, fraction)) * (w - 4);
  if (inner > 0) {
    roundRect(ctx, x + 2, y + 2, inner, h - 4, 3);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 11px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
}

function drawStarfield(ctx, camera, state, time) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, camera.width, camera.height);
  for (const star of state.galaxy.stars) {
    const parallax = 0.35 + star.layer * 0.25;
    let sx = (star.x * parallax - camera.x * parallax) % camera.width;
    let sy = (star.y * parallax - camera.y * parallax) % camera.height;
    if (sx < 0) sx += camera.width;
    if (sy < 0) sy += camera.height;
    const alpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.8 + star.twinkle));
    ctx.globalAlpha = alpha * (0.5 + star.layer * 0.25);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.globalAlpha = 1;
  // Nebulae drift behind everything.
  for (const nebula of state.galaxy.nebulae) {
    const sx = nebula.x - camera.x + camera.width / 2;
    const sy = nebula.y - camera.y + camera.height / 2;
    if (sx < -nebula.radius || sx > camera.width + nebula.radius || sy < -nebula.radius || sy > camera.height + nebula.radius) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, nebula.radius);
    g.addColorStop(0, NEBULA_COLORS[nebula.hue]);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, nebula.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function toScreen(camera, x, y) {
  return { x: x - camera.x + camera.width / 2, y: y - camera.y + camera.height / 2 };
}

function drawPlanet(ctx, camera, planet, time) {
  const p = toScreen(camera, planet.x, planet.y);
  if (p.x < -160 || p.x > camera.width + 160 || p.y < -160 || p.y > camera.height + 160) return;
  // Ring, where the world has one.
  if (planet.ring) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(p.x - planet.radius * 0.35, p.y - planet.radius * 0.35, planet.radius * 0.1, p.x, p.y, planet.radius);
  g.addColorStop(0, planet.color);
  g.addColorStop(1, '#0f172a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, planet.radius * 0.62, time * 0.05, time * 0.05 + Math.PI * 1.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(p.x, p.y, planet.radius * 0.85, time * 0.03 + 2, time * 0.03 + 2 + Math.PI * 0.8);
  ctx.stroke();
  // Surveyed worlds wear a gold ring; unsurveyed ones pulse a marker.
  if (planet.surveyed) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, planet.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const pulse = 1 + 0.12 * Math.sin(time * 3 + planet.angle * 5);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (planet.radius + 14) * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Relic marker and name label: only when the planet sits below the HUD bar,
  // so they never print over it.
  const labelsVisible = p.y - planet.radius > 58;
  if (planet.relic && !planet.relicTaken && labelsVisible) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('◆', p.x, p.y - planet.radius - 22);
  }
  if (labelsVisible) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(planet.name + (planet.surveyed ? ' ✓' : ''), p.x, p.y + planet.radius + 8);
  }
}

function drawShip(ctx, camera, state, time) {
  const ship = state.ship;
  const p = toScreen(camera, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  if (ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(-12, 3);
    ctx.lineTo(-12 - flick * 0.6, 0);
    ctx.lineTo(-12, -3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, 10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Scan ring while a scan is in progress.
  if (state.scanTarget && state.scanProgress > 0) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCANNING ' + Math.round(state.scanProgress * 100) + '%', p.x, p.y - 34);
  }
}

function drawWorld(ctx, camera, state, time) {
  drawStarfield(ctx, camera, state, time);
  const star = toScreen(camera, state.galaxy.cx, state.galaxy.cy);
  // Keplar Prime, with a flare glow when it flares.
  const flareGlow = state.flare > 0 ? 1 + 0.5 * Math.sin(time * 6) : 1;
  const g = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, 150 * flareGlow);
  g.addColorStop(0, 'rgba(255, 209, 102, 0.9)');
  g.addColorStop(0.25, 'rgba(249, 115, 22, 0.35)');
  g.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(star.x, star.y, 150 * flareGlow, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(star.x, star.y, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath();
  ctx.arc(star.x, star.y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Keplar Prime', star.x, star.y + 58);

  // Orbit paths.
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
  ctx.lineWidth = 1;
  for (const planet of state.galaxy.planets) {
    ctx.beginPath();
    ctx.arc(star.x, star.y, planet.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Station.
  const st = toScreen(camera, state.galaxy.station.x, state.galaxy.station.y);
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(state.galaxy.station.angle);
  ctx.strokeStyle = PALETTE.station;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-44, 0);
  ctx.lineTo(44, 0);
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 14);
  ctx.stroke();
  ctx.fillStyle = PALETTE.station;
  ctx.fillRect(-46, -6, 20, 12);
  ctx.fillRect(26, -6, 20, 12);
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Haven Relay — dock with E', st.x, st.y + 44);

  // Anomalies.
  for (const anomaly of state.galaxy.anomalies) {
    if (anomaly.scanned) continue;
    const a = toScreen(camera, anomaly.x, anomaly.y);
    const r = 12 + 4 * Math.sin(anomaly.pulse);
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(a.x, a.y, r * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e9d5ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', a.x, a.y + 4.5);
    ctx.fillStyle = '#d8b4fe';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(anomaly.name, a.x, a.y + 26);
  }

  // Pickups.
  for (const pickup of state.galaxy.pickups) {
    if (pickup.taken) continue;
    const pk = toScreen(camera, pickup.x, pickup.y + Math.sin(pickup.bob) * 4);
    ctx.fillStyle = pickup.kind === 'fuel' ? PALETTE.fuel : '#f472b6';
    ctx.beginPath();
    ctx.arc(pk.x, pk.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#04101f';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pickup.kind === 'fuel' ? 'F' : '+', pk.x, pk.y + 0.5);
  }

  // Asteroids.
  ctx.fillStyle = '#78716c';
  ctx.strokeStyle = '#57534e';
  for (const rock of state.galaxy.asteroids) {
    const r = toScreen(camera, rock.x, rock.y);
    if (r.x < -60 || r.x > camera.width + 60 || r.y < -60 || r.y > camera.height + 60) continue;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(rock.angle);
    ctx.beginPath();
    const points = 7;
    for (let i = 0; i < points; i += 1) {
      const a = (i / points) * Math.PI * 2;
      const rad = rock.size * (0.75 + 0.25 * Math.sin(i * 2.7 + rock.size));
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  for (const planet of state.galaxy.planets) drawPlanet(ctx, camera, planet, time);

  // Waypoint marker.
  if (state.waypoint) {
    const w = toScreen(camera, state.waypoint.x, state.waypoint.y);
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w.x, w.y, 10 + 3 * Math.sin(time * 5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w.x - 16, w.y);
    ctx.lineTo(w.x - 6, w.y);
    ctx.moveTo(w.x + 6, w.y);
    ctx.lineTo(w.x + 16, w.y);
    ctx.moveTo(w.x, w.y - 16);
    ctx.lineTo(w.x, w.y - 6);
    ctx.moveTo(w.x, w.y + 6);
    ctx.lineTo(w.x, w.y + 16);
    ctx.stroke();
  }

  drawShip(ctx, camera, state, time);
}

function drawMinimap(ctx, state, width, height) {
  const size = 168;
  const x0 = width - size - 14;
  const y0 = height - size - 14;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x0, y0, size, size, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.stroke();
  const scale = size / GALAXY.width;
  const px = (x) => x0 + x * scale;
  const py = (y) => y0 + y * scale;
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(px(state.galaxy.cx), py(state.galaxy.cy), 3, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of state.galaxy.planets) {
    ctx.fillStyle = planet.surveyed ? PALETTE.gold : planet.color;
    ctx.beginPath();
    ctx.arc(px(planet.x), py(planet.y), planet.surveyed ? 3 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(px(state.galaxy.station.x) - 3, py(state.galaxy.station.y) - 3, 6, 6);
  for (const anomaly of state.galaxy.anomalies) {
    if (anomaly.scanned) continue;
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(px(anomaly.x), py(anomaly.y), 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ship.
  ctx.save();
  ctx.translate(px(state.ship.x), py(state.ship.y));
  ctx.rotate(state.ship.angle);
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, 4.5);
  ctx.lineTo(-5, -4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE REACH', x0 + 6, y0 + 12);
}

function drawHUD(ctx, state, width, height, muted) {
  const ship = state.ship;
  // Top bar.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 12, 10, width - 24, 44, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.stroke();
  bar(ctx, 24, 20, 190, 24, ship.fuel / SHIP.fuelCapacity, PALETTE.fuel, 'FUEL', Math.round(ship.fuel) + '%');
  bar(ctx, 226, 20, 190, 24, ship.hull / SHIP.hullMax, PALETTE.hull, 'HULL', Math.round(ship.hull) + '%');
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const credits = '◈ ' + state.credits + ' CR';
  const relics = '◆ RELICS ' + state.relics + '/' + state.relicsTotal;
  const survey = '◎ SURVEY ' + state.surveyed + '/9  (' + Math.round(surveyFraction(state) * 100) + '%)';
  ctx.fillText(credits, 432, 32);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(relics, 540, 32);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(survey, 680, 32);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  const mins = Math.floor(state.time / 60);
  const secs = Math.floor(state.time % 60).toString().padStart(2, '0');
  ctx.fillText('SCORE ' + state.score + '   ' + mins + ':' + secs + (muted ? '   MUTED' : ''), width - 26, 32);

  // Flare warning.
  if (state.flare > 0) {
    ctx.fillStyle = 'rgba(248, 113, 113, 0.9)';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ SOLAR FLARE — HULL STRAIN ⚠', width / 2, 76);
  }

  // Discovery log, bottom-left: the record of what was found.
  const lines = state.log.slice(-5);
  const logW = Math.min(460, width - 220);
  const logH = 24 + lines.length * 17;
  const ly = height - logH - 12;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 12, ly, logW, logH, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', 22, ly + 14);
  ctx.font = '12px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  lines.forEach((entry, i) => {
    ctx.fillStyle = i === lines.length - 1 ? PALETTE.text : PALETTE.muted;
    const text = entry.text.length > 64 ? entry.text.slice(0, 64) + '…' : entry.text;
    ctx.fillText(text, 22, ly + 32 + i * 17);
  });

  // Toasts, centre-top under the bar.
  ctx.textAlign = 'center';
  state.toasts.forEach((toast, i) => {
    ctx.globalAlpha = Math.min(1, toast.left);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(toast.text, width / 2, 100 + i * 24);
  });
  ctx.globalAlpha = 1;

  // Controls hint, bottom-centre of the free space between the log and the minimap,
  // so it never prints over either panel.
  const mapX = width - 168 - 14;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows — thrust    Space — brake    E — scan / dock    Click — set waypoint    P — pause    M — mute', (12 + logW + mapX) / 2, height - 22);

  drawMinimap(ctx, state, width, height);
}

function overlay(ctx, width, height) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
  ctx.fillRect(0, 0, width, height);
}

function panel(ctx, width, height, w, h) {
  const x = (width - w) / 2;
  const y = (height - h) / 2;
  ctx.fillStyle = 'rgba(8, 14, 32, 0.92)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  return { x, y, w, h };
}

function drawTitle(ctx, state, width, height, best) {
  overlay(ctx, width, height);
  const p = panel(ctx, width, height, 620, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText('STARFALL', width / 2, p.y + 66);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('The Keplar Reach', width / 2, p.y + 100);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  const lines = [
    'Nine worlds. Five lost relics. One small ship and a whole Reach to chart.',
    'Survey every world, recover every relic, and the Aurora Gate will open.',
    '',
    'WASD / arrows — thrust      Space — brake      E — scan & dock',
    'Click anywhere — set an autopilot waypoint      P — pause      M — mute',
    'Dock at Haven Relay to refuel and repair. Mind the asteroids — and the flares.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, width / 2, p.y + 140 + i * 22));
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('— Press ENTER or click to launch —', width / 2, p.y + 296);
  if (best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Best score: ' + best, width / 2, p.y + 326);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('An original game. No network, no accounts, no downloads — it plays from its own files.', width / 2, p.y + 352);
}

function drawPaused(ctx, width, height) {
  overlay(ctx, width, height);
  const p = panel(ctx, width, height, 420, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText('PAUSED', width / 2, p.y + 62);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Press P to keep flying, R to start over.', width / 2, p.y + 100);
}

function drawOver(ctx, state, width, height, best) {
  overlay(ctx, width, height);
  const won = state.status === 'won';
  const p = panel(ctx, width, height, 620, 360);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? PALETTE.gold : '#f87171';
  ctx.font = '700 36px system-ui, sans-serif';
  ctx.fillText(won ? 'THE AURORA GATE OPENS' : 'LOST IN THE REACH', width / 2, p.y + 60);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(state.endReason, width / 2, p.y + 96);
  const mins = Math.floor(state.time / 60);
  const secs = Math.floor(state.time % 60).toString().padStart(2, '0');
  const rows = [
    'Worlds surveyed:  ' + state.surveyed + ' / 9',
    'Relics recovered:  ' + state.relics + ' / ' + state.relicsTotal,
    'Credits earned:  ' + state.credits,
    'Time:  ' + mins + ':' + secs,
    'Score:  ' + state.score + (state.score >= best && state.score > 0 ? '   — a new best!' : '   (best ' + best + ')'),
  ];
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px system-ui, sans-serif';
  rows.forEach((row, i) => ctx.fillText(row, width / 2, p.y + 140 + i * 24));
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('— Press R to fly again —', width / 2, p.y + 300);
}

/** Draw one frame. `screen` is one of the SCREEN_* constants. */
export function render(ctx, state, screen, width, height, time, best, muted) {
  const camera = cameraFor(state, width, height);
  drawWorld(ctx, camera, state, time);
  if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
    drawHUD(ctx, state, width, height, muted);
  }
  if (screen === SCREEN_TITLE) drawTitle(ctx, state, width, height, best);
  if (screen === SCREEN_PAUSED) drawPaused(ctx, width, height);
  if (screen === SCREEN_OVER) {
    drawHUD(ctx, state, width, height, muted);
    drawOver(ctx, state, width, height, best);
  }
}
