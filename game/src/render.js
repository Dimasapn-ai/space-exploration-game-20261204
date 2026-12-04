// render.js — everything the pilot sees: space, the ship, the HUD, the log.
// One job: draw one frame of the current game state onto the canvas.

import { CONFIG, STAR } from './config.js';
import { formatClock } from './log.js';

const FONT = "'Trebuchet MS', 'Segoe UI', sans-serif";
const MONO = "'Consolas', 'Menlo', monospace";

function drawStarfield(ctx, world, camera) {
  ctx.save();
  for (const s of world.stars) {
    const sx = (s.x - camera.x) * camera.zoom + camera.screenW / 2;
    const sy = (s.y - camera.y) * camera.zoom + camera.screenH / 2;
    if (sx < -4 || sx > camera.screenW + 4 || sy < -4 || sy > camera.screenH + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.7 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.tint;
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.restore();
}

function drawOrbits(ctx, world, camera) {
  ctx.save();
  ctx.strokeStyle = 'rgba(140, 180, 220, 0.16)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 7]);
  for (const p of world.planets) {
    ctx.beginPath();
    ctx.arc(camera.screenW / 2 - camera.x * camera.zoom, camera.screenH / 2 - camera.y * camera.zoom, p.orbitRadius * camera.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(camera.screenW / 2 - camera.x * camera.zoom, camera.screenH / 2 - camera.y * camera.zoom, world.station.orbitRadius * camera.zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function toScreen(camera, x, y) {
  return {
    x: (x - camera.x) * camera.zoom + camera.screenW / 2,
    y: (y - camera.y) * camera.zoom + camera.screenH / 2,
  };
}

function drawStar(ctx, camera) {
  const s = toScreen(camera, 0, 0);
  const r = STAR.radius * camera.zoom;
  const glow = ctx.createRadialGradient(s.x, s.y, r * 0.2, s.x, s.y, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.5)');
  glow.addColorStop(0.4, 'rgba(255, 150, 60, 0.14)');
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(s.x - r * 3.2, s.y - r * 3.2, r * 6.4, r * 6.4);
  const body = ctx.createRadialGradient(s.x - r * 0.25, s.y - r * 0.25, r * 0.1, s.x, s.y, r);
  body.addColorStop(0, STAR.coreColor);
  body.addColorStop(0.7, STAR.color);
  body.addColorStop(1, '#e2701d');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff8e0';
  ctx.font = `bold ${Math.max(11, 13 * camera.zoom)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SOLACE', s.x, s.y + r + 18);
}

function drawPlanet(ctx, world, camera, p, mouseWorld) {
  const s = toScreen(camera, p.x, p.y);
  const r = p.radius * camera.zoom;
  if (s.x < -r - 80 || s.x > camera.screenW + r + 80 || s.y < -r - 80 || s.y > camera.screenH + r + 80) return;

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(s.x, s.y, r * 0.7, s.x, s.y, r * 1.7);
  glow.addColorStop(0, p.color + '44');
  glow.addColorStop(1, p.color + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(s.x - r * 1.7, s.y - r * 1.7, r * 3.4, r * 3.4);

  // Body: dark side + lit crescent from the star.
  const lit = ctx.createRadialGradient(
    s.x - r * 0.5, s.y - r * 0.5, r * 0.1, s.x, s.y, r,
  );
  lit.addColorStop(0, p.color);
  lit.addColorStop(0.65, p.color);
  lit.addColorStop(1, p.darkColor);
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface markings, placed deterministically by planet id.
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = p.detailColor;
  ctx.globalAlpha = 0.5;
  const seed = p.id.charCodeAt(0) * 7 + p.id.length;
  for (let i = 0; i < 5; i++) {
    const a = seed + i * 1.7;
    const bx = s.x + Math.cos(a) * r * 0.55;
    const by = s.y + Math.sin(a * 1.3) * r * 0.5;
    ctx.beginPath();
    ctx.ellipse(bx, by, r * 0.34, r * 0.14, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Rings for the gas giant.
  if (p.id === 'vorrak') {
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 217, 160, 0.55)';
    ctx.lineWidth = Math.max(2, 5 * camera.zoom);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 217, 160, 0.3)';
    ctx.lineWidth = Math.max(1, 2.5 * camera.zoom);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, r * 1.95, r * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Charted marker: a small ring + check.
  if (p.charted) {
    ctx.save();
    ctx.strokeStyle = p.scanFlash > 0 ? `rgba(120, 255, 170, ${0.4 + p.scanFlash * 0.6})` : 'rgba(120, 255, 170, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#78ffaa';
    ctx.font = `bold ${Math.max(11, 13 * camera.zoom)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('✓ CHARTED', s.x, s.y - r - 14);
  }

  // Name + kind, and a hover highlight when the mouse is near.
  const hovered = mouseWorld && Math.hypot(mouseWorld.x - p.x, mouseWorld.y - p.y) < p.radius + 30;
  ctx.fillStyle = hovered ? '#ffffff' : '#dfe9f5';
  ctx.font = `bold ${Math.max(12, 15 * camera.zoom)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), s.x, s.y + r + 20);
  ctx.fillStyle = '#8fa8c0';
  ctx.font = `${Math.max(10, 12 * camera.zoom)}px ${FONT}`;
  ctx.fillText(p.charted ? p.kind : 'uncharted world', s.x, s.y + r + 36);
  if (p.charted) {
    ctx.fillStyle = '#ffd27d';
    ctx.fillText(`${p.resourceLabel} — press F nearby to harvest`, s.x, s.y + r + 52);
  }
}

function drawStation(ctx, world, camera) {
  const st = world.station;
  const s = toScreen(camera, st.x, st.y);
  const r = st.radius * camera.zoom;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(world.time * 0.25);
  ctx.strokeStyle = '#7dd7ff';
  ctx.lineWidth = Math.max(2, 3 * camera.zoom);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.moveTo(0, -r);
  ctx.lineTo(0, r);
  ctx.stroke();
  ctx.fillStyle = '#bfeaff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#bfeaff';
  ctx.font = `bold ${Math.max(11, 13 * camera.zoom)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('BEACON STATION', s.x, s.y + r + 18);
  ctx.fillStyle = '#8fa8c0';
  ctx.font = `${Math.max(10, 12 * camera.zoom)}px ${FONT}`;
  ctx.fillText('dock here to refuel & repair', s.x, s.y + r + 34);
}

function drawAsteroids(ctx, world, camera) {
  ctx.save();
  for (const a of world.asteroids) {
    const s = toScreen(camera, a.x, a.y);
    const r = a.size * camera.zoom;
    if (s.x < -r - 20 || s.x > camera.screenW + r + 20 || s.y < -r - 20 || s.y > camera.screenH + r + 20) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(a.rotation);
    ctx.fillStyle = '#6f6a63';
    ctx.strokeStyle = '#9a938a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const rr = r * (0.75 + 0.25 * Math.sin(a.seed + i * 2.4));
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawShip(ctx, ship, camera) {
  const s = toScreen(camera, ship.x, ship.y);
  const r = CONFIG.shipRadius * camera.zoom;

  // Exhaust trail.
  for (const t of ship.trail) {
    const p = toScreen(camera, t.x, t.y);
    ctx.globalAlpha = Math.max(0, t.life / 0.45) * 0.8;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5 * camera.zoom + t.life * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The Kestrel: a dart silhouette you can pick out at a glance.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#e8f1f8';
  ctx.strokeStyle = '#5d7a94';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#7dd7ff';
  ctx.beginPath();
  ctx.arc(6, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 10 + Math.random() * 8;
    ctx.fillStyle = '#ffcf5e';
    ctx.beginPath();
    ctx.moveTo(-12, -4);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Heat warning ring.
  if (ship.heatWarning) {
    ctx.strokeStyle = 'rgba(255, 90, 60, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 8 + Math.sin(Date.now() / 90) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  void r;
}

function drawScanPulse(ctx, scanner, camera) {
  if (!scanner.pulse) return;
  const s = toScreen(camera, scanner.pulse.x, scanner.pulse.y);
  const r = scanner.pulse.radius * camera.zoom;
  const fade = Math.max(0, 1 - scanner.pulse.radius / (CONFIG.scanRadius + 160));
  ctx.save();
  ctx.strokeStyle = `rgba(125, 215, 255, ${0.7 * fade})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(125, 215, 255, ${0.3 * fade})`;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawNavLine(ctx, ship, world, camera, navTarget) {
  if (!navTarget) return;
  const from = toScreen(camera, ship.x, ship.y);
  const target = navTarget.kind === 'station'
    ? toScreen(camera, world.station.x, world.station.y)
    : toScreen(camera, navTarget.target.x, navTarget.target.y);
  const dist = Math.hypot(ship.x - navTarget.target.x, ship.y - navTarget.target.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 210, 125, 0.7)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd27d';
  ctx.font = `bold 12px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText(`NAV → ${navTarget.target.name.toUpperCase()}  ${Math.round(dist)} km`, target.x + 12, target.y - 12);
  ctx.restore();
}

// ---------- HUD (screen space) ----------

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(8, 16, 28, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4);
  ctx.strokeStyle = 'rgba(160, 200, 235, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#dfe9f5';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h / 2 + 4);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w - 6, y + h / 2 + 4);
}

function drawHud(ctx, game) {
  const { ship, world, timeLeft } = game;
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;

  // Top bar.
  ctx.fillStyle = 'rgba(6, 12, 22, 0.78)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = '#ffd27d';
  ctx.font = 'bold 17px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('HALCYON REACH', 16, 29);
  ctx.fillStyle = '#8fa8c0';
  ctx.font = '12px ' + FONT;
  ctx.fillText('  ·  survey ship KESTREL', 168, 29);

  ctx.textAlign = 'right';
  const clockColor = timeLeft < 60 ? '#ff6b5e' : '#dfe9f5';
  ctx.fillStyle = clockColor;
  ctx.font = 'bold 16px ' + MONO;
  ctx.fillText(`WINDOW ${formatClock(timeLeft)}`, W - 16, 20);
  ctx.fillStyle = '#8fa8c0';
  ctx.font = '12px ' + FONT;
  ctx.fillText(`charted ${game.charted} / 5 worlds`, W - 16, 38);

  // Left gauges.
  const gx = 16;
  const gy = 62;
  bar(ctx, gx, gy, 220, 20, ship.fuel / CONFIG.fuelMax, ship.fuel < 25 ? '#ff6b5e' : '#ffb347', 'FUEL', `${Math.round(ship.fuel)}%`);
  bar(ctx, gx, gy + 26, 220, 20, ship.hull / CONFIG.hullMax, ship.hull < 30 ? '#ff6b5e' : '#7dd7ff', 'HULL', `${Math.round(ship.hull)}%`);
  ctx.fillStyle = '#dfe9f5';
  ctx.font = 'bold 13px ' + MONO;
  ctx.textAlign = 'left';
  ctx.fillText(`ORE ${ship.ore}`, gx, gy + 66);
  ctx.fillText(`DATA ${ship.data}`, gx + 90, gy + 66);
  ctx.fillStyle = '#8fa8c0';
  ctx.font = '12px ' + FONT;
  const speed = Math.hypot(ship.vx, ship.vy);
  ctx.fillText(`speed ${Math.round(speed)} m/s`, gx, gy + 86);
  ctx.fillText(`zoom ${Math.round(game.camera.zoom * 100)}%  (wheel)`, gx, gy + 104);

  // Warnings.
  let warnY = gy + 128;
  if (ship.fuel < 25) {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('⚠ LOW FUEL — refuel at Cindral or Beacon', gx, warnY);
    warnY += 20;
  }
  if (ship.heatWarning) {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('⚠ TOO CLOSE TO SOLACE — hull burning', gx, warnY);
    warnY += 20;
  }
  if (ship.hull < 30) {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('⚠ HULL CRITICAL — dock at Beacon to repair', gx, warnY);
  }

  // Scan / harvest buttons (mouse clickable) + hints.
  const bx = W - 236;
  const by = H - 116;
  drawButton(ctx, bx, by, 220, 34, 'SCAN  [E]', game.scanner.cooldown > 0 ? `cooling ${game.scanner.cooldown.toFixed(1)}s` : 'pulse 720 km', game.scanner.cooldown <= 0);
  const target = game.harvestTarget;
  const canHarvest = !!target && !game.scanner.harvest;
  drawButton(ctx, bx, by + 42, 220, 34, target ? (target.kind === 'station' ? 'DOCK  [F]' : 'HARVEST  [F]') : 'HARVEST  [F]', target ? target.target.name : 'fly close & slow to a world', canHarvest);
  if (game.scanner.harvest) {
    const h = game.scanner.harvest;
    const frac = 1 - h.secondsLeft / h.total;
    ctx.fillStyle = 'rgba(8, 16, 28, 0.8)';
    ctx.fillRect(bx, by - 30, 220, 20);
    ctx.fillStyle = '#78ffaa';
    ctx.fillRect(bx + 2, by - 28, 216 * frac, 16);
    ctx.fillStyle = '#dfe9f5';
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(h.kind === 'station' ? 'DOCKING…' : 'HARVESTING…', bx + 110, by - 15);
  }

  // Bottom hint line.
  ctx.fillStyle = 'rgba(6, 12, 22, 0.7)';
  ctx.fillRect(0, H - 26, W, 26);
  ctx.fillStyle = '#8fa8c0';
  ctx.font = '12px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('W thrust · A/D steer · E scan · F dock/harvest · click a world to set nav · P pause · M mute', W / 2, H - 8);

  drawMinimap(ctx, game);
  drawLogPanel(ctx, game);
}

function drawButton(ctx, x, y, w, h, label, sub, enabled) {
  ctx.fillStyle = enabled ? 'rgba(20, 48, 74, 0.9)' : 'rgba(16, 28, 42, 0.75)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = enabled ? '#7dd7ff' : 'rgba(140, 170, 200, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = enabled ? '#eaf6ff' : '#7d93a8';
  ctx.font = 'bold 13px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 10, y + 15);
  ctx.fillStyle = '#8fa8c0';
  ctx.font = '11px ' + FONT;
  ctx.fillText(sub, x + 10, y + 29);
}

function drawMinimap(ctx, game) {
  const { world, ship } = game;
  const size = 150;
  const x0 = 16;
  const y0 = CONFIG.canvasHeight - size - 36;
  const scale = size / 2 / 4000;
  ctx.fillStyle = 'rgba(6, 12, 22, 0.75)';
  ctx.fillRect(x0 - 6, y0 - 22, size + 12, size + 28);
  ctx.strokeStyle = 'rgba(160, 200, 235, 0.4)';
  ctx.strokeRect(x0 - 6, y0 - 22, size + 12, size + 28);
  ctx.fillStyle = '#8fa8c0';
  ctx.font = 'bold 10px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM MAP', x0, y0 - 8);

  const cx = x0 + size / 2;
  const cy = y0 + size / 2;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  for (const p of world.planets) {
    ctx.fillStyle = p.charted ? '#78ffaa' : p.color;
    ctx.beginPath();
    ctx.arc(cx + p.x * scale, cy + p.y * scale, p.charted ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7dd7ff';
  ctx.fillRect(cx + world.station.x * scale - 2, cy + world.station.y * scale - 2, 4, 4);
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 6, 0, Math.PI * 2);
  ctx.stroke();
}

function drawLogPanel(ctx, game) {
  const W = CONFIG.canvasWidth;
  const x0 = W - 340;
  const y0 = 62;
  const w = 324;
  const colors = { info: '#b9c9da', discovery: '#78ffaa', warning: '#ff9d6b', good: '#7dd7ff' };

  // Lay each entry out with its own height: timestamp line + wrapped lines.
  // Measure with the same font the lines are drawn in.
  ctx.font = '12px ' + FONT;
  const rows = game.log.entries.map((e) => {
    const lines = wrapLines(ctx, e.text, w - 20).slice(0, 3);
    return { e, lines, height: 16 + lines.length * 14 + 10 };
  });
  const h = 30 + rows.reduce((sum, r) => sum + r.height, 0) + 8;

  ctx.fillStyle = 'rgba(6, 12, 22, 0.78)';
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = 'rgba(160, 200, 235, 0.35)';
  ctx.strokeRect(x0, y0, w, h);
  ctx.fillStyle = '#ffd27d';
  ctx.font = 'bold 12px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x0 + 10, y0 + 19);

  let y = y0 + 30;
  for (const row of rows) {
    ctx.fillStyle = '#6d8299';
    ctx.font = '10px ' + MONO;
    ctx.fillText(formatClock(row.e.time), x0 + 10, y + 4);
    ctx.fillStyle = colors[row.e.kind] || colors.info;
    ctx.font = '12px ' + FONT;
    row.lines.forEach((line, i) => ctx.fillText(line, x0 + 10, y + 18 + i * 14));
    y += row.height;
  }
}

// Split text into lines that fit maxWidth (no drawing here).
function wrapLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// ---------- Screens ----------

function drawTitle(ctx, game) {
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(4, 8, 16, 0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd27d';
  ctx.font = 'bold 54px ' + FONT;
  ctx.fillText('HALCYON REACH', W / 2, 150);
  ctx.fillStyle = '#7dd7ff';
  ctx.font = '20px ' + FONT;
  ctx.fillText('a survey of five uncharted worlds', W / 2, 188);

  ctx.fillStyle = '#dfe9f5';
  ctx.font = '16px ' + FONT;
  const story = [
    'You are the pilot of the survey ship Kestrel.',
    'The Reach holds five worlds no one has charted. Your window is 8 minutes.',
    'Scan each world, harvest what it offers, mind your fuel —',
    'then bring the Kestrel home to Beacon Station.',
  ];
  story.forEach((line, i) => ctx.fillText(line, W / 2, 250 + i * 26));

  ctx.fillStyle = '#8fa8c0';
  ctx.font = '15px ' + MONO;
  const controls = [
    'W / ↑  thrust      A / D  steer',
    'E  scan pulse      F  dock / harvest',
    'click a world to set nav    wheel to zoom    P pause    M mute',
  ];
  controls.forEach((line, i) => ctx.fillText(line, W / 2, 400 + i * 26));

  ctx.fillStyle = '#78ffaa';
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillText('— press ENTER or click to launch —', W / 2, 510);
  ctx.fillStyle = '#6d8299';
  ctx.font = '13px ' + FONT;
  ctx.fillText('fuel and time make every route a decision · asteroids bite · Solace burns', W / 2, 548);
}

function drawEndScreen(ctx, game, won, reason) {
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  ctx.fillStyle = won ? 'rgba(4, 20, 12, 0.85)' : 'rgba(20, 6, 6, 0.85)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#78ffaa' : '#ff6b5e';
  ctx.font = 'bold 46px ' + FONT;
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION LOST', W / 2, 190);
  ctx.fillStyle = '#dfe9f5';
  ctx.font = '17px ' + FONT;
  const lines = reason.split('\n');
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 240 + i * 26));

  ctx.fillStyle = '#ffd27d';
  ctx.font = 'bold 18px ' + MONO;
  const score = game.score;
  ctx.fillText(`SCORE  ${score.total}`, W / 2, 330);
  ctx.fillStyle = '#b9c9da';
  ctx.font = '15px ' + MONO;
  ctx.fillText(`worlds charted ${game.charted} / 5    data ${game.ship.data}    ore ${game.ship.ore}    hull ${Math.round(game.ship.hull)}%`, W / 2, 362);
  ctx.fillText(`time left ${formatClock(game.timeLeft)}    fuel ${Math.round(game.ship.fuel)}%`, W / 2, 388);

  ctx.fillStyle = '#78ffaa';
  ctx.font = 'bold 18px ' + FONT;
  ctx.fillText('— press R to fly again —', W / 2, 460);
}

// ---------- Frame ----------

export function render(ctx, game) {
  const { world, ship, camera } = game;
  ctx.fillStyle = '#04070f';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);

  if (game.phase === 'title') {
    // Title over a slow drift through the system.
    drawStarfield(ctx, world, camera);
    drawOrbits(ctx, world, camera);
    drawStar(ctx, camera);
    for (const p of world.planets) drawPlanet(ctx, world, camera, p, null);
    drawStation(ctx, world, camera);
    drawAsteroids(ctx, world, camera);
    drawTitle(ctx, game);
    return;
  }

  drawStarfield(ctx, world, camera);
  drawOrbits(ctx, world, camera);
  drawStar(ctx, camera);
  for (const p of world.planets) drawPlanet(ctx, world, camera, p, game.mouseWorld);
  drawStation(ctx, world, camera);
  drawAsteroids(ctx, world, camera);
  drawScanPulse(ctx, game.scanner, camera);
  drawNavLine(ctx, ship, world, camera, game.navTarget);
  drawShip(ctx, ship, camera);

  drawHud(ctx, game);

  if (game.phase === 'won' || game.phase === 'lost') {
    drawEndScreen(ctx, game, game.phase === 'won', game.endReason);
  } else if (game.paused) {
    ctx.fillStyle = 'rgba(4, 8, 16, 0.6)';
    ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
    ctx.fillStyle = '#dfe9f5';
    ctx.font = 'bold 34px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2);
  }
}
