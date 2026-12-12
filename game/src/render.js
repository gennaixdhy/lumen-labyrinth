// Rendering for Lumen Labyrinth: the lantern-lit maze viewport, the filling
// map, the HUD panel, and the title / finish cards. Pure canvas, no images.

import { gateOpen, shardsHeld, exploredPercent, formatTime } from './world.js';

const HUD_W = 312;

export function makeView(width, height) {
  return { width, height, cell: 52, camX: 0, camY: 0, viewW: width - HUD_W, viewH: height };
}

function layoutCamera(view, run) {
  view.viewW = view.width - HUD_W;
  view.viewH = view.height;
  view.cell = Math.max(38, Math.min(56, view.viewW / 16.5));
  const mazeW = run.maze.cols * view.cell;
  const mazeH = run.maze.rows * view.cell;
  const px = (run.player.x + 0.5) * view.cell;
  const py = (run.player.y + 0.5) * view.cell;
  view.camX = mazeW <= view.viewW ? (view.viewW - mazeW) / 2
    : Math.max(view.viewW - mazeW, Math.min(0, view.viewW / 2 - px));
  view.camY = mazeH <= view.viewH ? (view.viewH - mazeH) / 2
    : Math.max(view.viewH - mazeH, Math.min(0, view.viewH / 2 - py));
}

export function screenToCell(view, run, mx, my) {
  if (mx > view.viewW) return null;
  const cx = Math.floor((mx - view.camX) / view.cell);
  const cy = Math.floor((my - view.camY) / view.cell);
  return run.maze.at(cx, cy);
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

function cellAlpha(run, cell) {
  if (run.explored.has(cell)) return 1;
  const d = Math.hypot(cell.x - run.player.x, cell.y - run.player.y);
  return d < 4.2 ? 0.5 : 0.27; // a dim silhouette beyond the lantern light
}

function drawFloors(ctx, view, run) {
  const pal = run.spec.palette;
  const c = view.cell;
  for (const cell of run.maze.cells) {
    const x = view.camX + cell.x * c;
    const y = view.camY + cell.y * c;
    if (x + c < 0 || y + c < 0 || x > view.viewW || y > view.viewH) continue;
    ctx.globalAlpha = cellAlpha(run, cell);
    ctx.fillStyle = (cell.x + cell.y) % 2 ? pal.floor : pal.floorAlt;
    ctx.fillRect(x, y, c + 1, c + 1);
    if (run.explored.has(cell)) {
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.beginPath();
      ctx.arc(x + c / 2, y + c / 2, 2.2, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function wallSegment(ctx, x1, y1, x2, y2, pal, alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = pal.wall;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = pal.wallTop;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(x1, y1 - 3); ctx.lineTo(x2, y2 - 3); ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawWalls(ctx, view, run) {
  const pal = run.spec.palette;
  const c = view.cell;
  for (const cell of run.maze.cells) {
    const x = view.camX + cell.x * c;
    const y = view.camY + cell.y * c;
    if (x + c < -20 || y + c < -20 || x > view.viewW + 20 || y > view.viewH + 20) continue;
    const a = cellAlpha(run, cell);
    if (cell.n) wallSegment(ctx, x, y, x + c, y, pal, a);
    if (cell.w) wallSegment(ctx, x, y, x, y + c, pal, a);
    if (cell.x === run.maze.cols - 1 && cell.e) wallSegment(ctx, x + c, y, x + c, y + c, pal, a);
    if (cell.y === run.maze.rows - 1 && cell.s) wallSegment(ctx, x, y + c, x + c, y + c, pal, a);
  }
}

function drawExitGate(ctx, view, run, now) {
  const pal = run.spec.palette;
  const c = view.cell;
  const cx = view.camX + (run.exit.x + 0.5) * c;
  const cy = view.camY + (run.exit.y + 0.5) * c;
  const open = gateOpen(run);
  // Beacon: the way out is always marked, even through the dark.
  const beam = ctx.createLinearGradient(cx, cy - c * 3.2, cx, cy);
  beam.addColorStop(0, 'rgba(255,217,138,0)');
  beam.addColorStop(1, open ? 'rgba(255,217,138,0.5)' : 'rgba(160,180,255,0.32)');
  ctx.fillStyle = beam;
  const w = c * (0.34 + Math.sin(now * 2.4) * 0.04);
  ctx.fillRect(cx - w / 2, cy - c * 3.2, w, c * 3.2);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, c * 1.15);
  glow.addColorStop(0, open ? 'rgba(255,224,150,0.85)' : 'rgba(150,170,255,0.55)');
  glow.addColorStop(1, 'rgba(255,224,150,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, c * 1.15, 0, 6.29); ctx.fill();
  // Arch
  ctx.strokeStyle = open ? '#ffd98a' : '#93a7e8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - c * 0.3, cy + c * 0.36);
  ctx.lineTo(cx - c * 0.3, cy - c * 0.05);
  ctx.arc(cx, cy - c * 0.05, c * 0.3, Math.PI, 0);
  ctx.lineTo(cx + c * 0.3, cy + c * 0.36);
  ctx.stroke();
  ctx.fillStyle = open ? '#fff3cf' : '#c9d6ff';
  ctx.font = `700 ${Math.round(c * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', cx, cy + c * 0.16);
  if (!open) ctx.fillText('🔒', cx, cy - c * 0.52);
  // Lock pips: one per shard still missing.
  const missing = run.shards.length - shardsHeld(run);
  for (let i = 0; i < missing; i++) {
    ctx.fillStyle = '#93a7e8';
    ctx.beginPath();
    ctx.arc(cx + (i - (missing - 1) / 2) * 13, cy + c * 0.52, 4, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = pal.glow;
}

function drawShard(ctx, view, shard, now) {
  if (shard.taken) return;
  const c = view.cell;
  const cx = view.camX + (shard.cell.x + 0.5) * c;
  const cy = view.camY + (shard.cell.y + 0.5) * c + Math.sin(now * 2.6 + shard.bob) * 4;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, c * 0.75);
  glow.addColorStop(0, 'rgba(255,205,90,0.75)');
  glow.addColorStop(1, 'rgba(255,205,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, c * 0.75, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(now * 1.8 + shard.bob) * 0.25);
  ctx.fillStyle = '#ffcf5a';
  ctx.beginPath();
  ctx.moveTo(0, -c * 0.3); ctx.lineTo(c * 0.17, 0); ctx.lineTo(0, c * 0.3); ctx.lineTo(-c * 0.17, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff0bd';
  ctx.beginPath();
  ctx.moveTo(0, -c * 0.3); ctx.lineTo(c * 0.17, 0); ctx.lineTo(0, 0); ctx.lineTo(-c * 0.17, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawChalkAndFlag(ctx, view, run, now) {
  const c = view.cell;
  ctx.strokeStyle = 'rgba(240,248,255,0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const cell of run.chalk) {
    const cx = view.camX + (cell.x + 0.5) * c;
    const cy = view.camY + (cell.y + 0.5) * c;
    const r = c * 0.17;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
  if (run.destination) {
    const cx = view.camX + (run.destination.x + 0.5) * c;
    const cy = view.camY + (run.destination.y + 0.5) * c;
    ctx.strokeStyle = '#7fe7d2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy + c * 0.3); ctx.lineTo(cx, cy - c * 0.32);
    ctx.stroke();
    ctx.fillStyle = '#7fe7d2';
    ctx.beginPath();
    const wave = Math.sin(now * 6) * 2;
    ctx.moveTo(cx, cy - c * 0.32);
    ctx.lineTo(cx + c * 0.34, cy - c * 0.22 + wave);
    ctx.lineTo(cx, cy - c * 0.1);
    ctx.closePath(); ctx.fill();
  }
}

function drawWisp(ctx, view, wisp, now) {
  const c = view.cell;
  const cx = view.camX + (wisp.x + 0.5) * c;
  const cy = view.camY + (wisp.y + 0.5) * c + Math.sin(now * 3.4 + wisp.phase) * 3.5;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, c * 0.62);
  glow.addColorStop(0, 'rgba(140,220,255,0.65)');
  glow.addColorStop(1, 'rgba(140,220,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, c * 0.62, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#bfe9ff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - c * 0.3);
  ctx.quadraticCurveTo(cx + c * 0.24, cy - c * 0.05, cx + c * 0.15, cy + c * 0.22);
  ctx.quadraticCurveTo(cx + c * 0.06, cy + c * 0.12, cx, cy + c * 0.3);
  ctx.quadraticCurveTo(cx - c * 0.06, cy + c * 0.12, cx - c * 0.15, cy + c * 0.22);
  ctx.quadraticCurveTo(cx - c * 0.24, cy - c * 0.05, cx, cy - c * 0.3);
  ctx.fill();
  ctx.fillStyle = '#12304a';
  ctx.beginPath();
  ctx.arc(cx - c * 0.07, cy - c * 0.06, 2.6, 0, 6.29);
  ctx.arc(cx + c * 0.07, cy - c * 0.06, 2.6, 0, 6.29);
  ctx.fill();
}

function drawPlayer(ctx, view, run, now) {
  const c = view.cell;
  const p = run.player;
  const cx = view.camX + (p.x + 0.5) * c;
  const cy = view.camY + (p.y + 0.5) * c;
  const bob = p.moving ? Math.abs(Math.sin(now * 11)) * 2.5 : Math.sin(now * 2) * 1;
  // Lantern light pool
  const light = ctx.createRadialGradient(cx, cy, 4, cx, cy, c * 3.1);
  light.addColorStop(0, 'rgba(255,214,140,0.34)');
  light.addColorStop(0.55, 'rgba(255,190,110,0.13)');
  light.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = light;
  ctx.beginPath(); ctx.arc(cx, cy, c * 3.1, 0, 6.29); ctx.fill();
  if (p.invulnerable > 0 && Math.floor(now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow + cloak
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(cx, cy + c * 0.34, c * 0.24, c * 0.09, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#c94f38';
  ctx.beginPath();
  ctx.moveTo(cx, cy - c * 0.34 - bob);
  ctx.quadraticCurveTo(cx + c * 0.27, cy - c * 0.05 - bob, cx + c * 0.23, cy + c * 0.34);
  ctx.quadraticCurveTo(cx, cy + c * 0.24, cx - c * 0.23, cy + c * 0.34);
  ctx.quadraticCurveTo(cx - c * 0.27, cy - c * 0.05 - bob, cx, cy - c * 0.34 - bob);
  ctx.fill();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(cx, cy - c * 0.14 - bob, c * 0.14, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8f3524';
  ctx.beginPath(); ctx.arc(cx, cy - c * 0.2 - bob, c * 0.16, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  // Lantern held toward facing
  const lx = cx + p.dirX * c * 0.34;
  const ly = cy + p.dirY * c * 0.3 + c * 0.05 - bob * 0.5;
  const lamp = ctx.createRadialGradient(lx, ly, 1, lx, ly, c * 0.42);
  lamp.addColorStop(0, 'rgba(255,236,180,0.95)');
  lamp.addColorStop(1, 'rgba(255,200,100,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath(); ctx.arc(lx, ly, c * 0.42, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#5a3a1e';
  ctx.lineWidth = 2.5;
  roundRect(ctx, lx - 6, ly - 8, 12, 16, 3); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, lx - 4, ly - 5, 8, 10, 2); ctx.fill();
  ctx.globalAlpha = 1;
  // Compass hint arrow
  if (run.hintTarget && now < run.hintUntil) {
    const ang = Math.atan2(run.hintTarget.y - p.y, run.hintTarget.x - p.x);
    const ax = cx + Math.cos(ang) * c * 0.85;
    const ay = cy + Math.sin(ang) * c * 0.85;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-3, 0); ctx.lineTo(-8, 8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawMinimap(ctx, run, x, y, w) {
  const pal = run.spec.palette;
  const cellW = w / run.maze.cols;
  const cellH = cellW;
  const h = cellH * run.maze.rows;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 10); ctx.fill();
  for (const cell of run.maze.cells) {
    if (!run.explored.has(cell)) continue;
    ctx.globalAlpha = (cell.x + cell.y) % 2 ? 0.5 : 0.68;
    ctx.fillStyle = pal.wall;
    ctx.fillRect(x + cell.x * cellW, y + cell.y * cellH, cellW + 0.5, cellH + 0.5);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = pal.wallTop;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (const cell of run.maze.cells) {
    if (!run.explored.has(cell)) continue;
    const cx = x + cell.x * cellW;
    const cy = y + cell.y * cellH;
    if (cell.n) { ctx.moveTo(cx, cy); ctx.lineTo(cx + cellW, cy); }
    if (cell.w) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + cellH); }
    if (cell.x === run.maze.cols - 1 && cell.e) { ctx.moveTo(cx + cellW, cy); ctx.lineTo(cx + cellW, cy + cellH); }
    if (cell.y === run.maze.rows - 1 && cell.s) { ctx.moveTo(cx, cy + cellH); ctx.lineTo(cx + cellW, cy + cellH); }
  }
  ctx.stroke();
  for (const cell of run.chalk) {
    ctx.fillStyle = '#f0f8ff';
    ctx.fillRect(x + (cell.x + 0.35) * cellW, y + (cell.y + 0.35) * cellH, cellW * 0.3, cellH * 0.3);
  }
  for (const shard of run.shards) {
    if (shard.taken || !run.explored.has(shard.cell)) continue;
    ctx.fillStyle = '#ffcf5a';
    ctx.beginPath();
    ctx.arc(x + (shard.cell.x + 0.5) * cellW, y + (shard.cell.y + 0.5) * cellH, 3.4, 0, 6.29);
    ctx.fill();
  }
  // The exit beacon shows on the map even before you reach it.
  ctx.fillStyle = gateOpen(run) ? '#ffd98a' : '#93a7e8';
  const ex = x + (run.exit.x + 0.5) * cellW;
  const ey = y + (run.exit.y + 0.5) * cellH;
  ctx.beginPath();
  ctx.moveTo(ex, ey - 5); ctx.lineTo(ex + 4.5, ey + 4); ctx.lineTo(ex - 4.5, ey + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff7a5c';
  ctx.beginPath();
  ctx.arc(x + (run.player.x + 0.5) * cellW, y + (run.player.y + 0.5) * cellH, 4, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  return h;
}

function statRow(ctx, x, y, label, value, pal) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(220,235,245,0.62)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f4f9fc';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(value, x + HUD_W - 44, y + 1);
  ctx.fillStyle = pal.accent;
}

function drawButton(ctx, buttons, id, x, y, w, h, label, primary) {
  ctx.fillStyle = primary ? '#e8a33d' : 'rgba(255,255,255,0.09)';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = primary ? '#ffd98a' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  ctx.fillStyle = primary ? '#2a1802' : '#eaf3f8';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5);
  buttons.push({ id, x, y, w, h });
}

function drawHud(ctx, view, run, now, buttons) {
  const pal = run.spec.palette;
  const x0 = view.viewW;
  ctx.fillStyle = 'rgba(9,14,22,0.96)';
  ctx.fillRect(x0, 0, HUD_W, view.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.beginPath(); ctx.moveTo(x0 + 0.5, 0); ctx.lineTo(x0 + 0.5, view.height); ctx.stroke();
  const x = x0 + 22;
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.glow;
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText('Lumen Labyrinth', x, 38);
  ctx.fillStyle = 'rgba(220,235,245,0.7)';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText(`Level ${run.level} · ${pal.name}`, x, 59);

  // Timer, big and counted, with the par to beat.
  const total = run.time + run.penaltySeconds;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText(formatTime(total), x, 106);
  ctx.fillStyle = total <= run.spec.parSeconds ? pal.accent : '#ff9a7a';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText(`par ${formatTime(run.spec.parSeconds)}${run.penaltySeconds ? ` · +${run.penaltySeconds}s wisp penalty` : ''}`, x + 118, 106);

  statRow(ctx, x, 138, 'SCORE', String(run.score), pal);
  statRow(ctx, x, 164, 'STEPS', String(run.steps), pal);
  statRow(ctx, x, 190, 'MAP FILLED', `${exploredPercent(run)}%`, pal);

  // Shard pips
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(220,235,245,0.62)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('SUN SHARDS', x, 222);
  run.shards.forEach((shard, i) => {
    const cx = x + 128 + i * 34;
    const cy = 216;
    ctx.fillStyle = shard.taken ? '#ffcf5a' : 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11); ctx.lineTo(cx + 7, cy); ctx.lineTo(cx, cy + 11); ctx.lineTo(cx - 7, cy);
    ctx.closePath(); ctx.fill();
  });
  ctx.fillStyle = gateOpen(run) ? '#ffd98a' : 'rgba(220,235,245,0.62)';
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.fillText(gateOpen(run) ? 'Gate open — run for the beacon!' : 'Gate locked: find 3 shards', x, 248);

  const mapH = drawMinimap(ctx, run, x + 6, 272, HUD_W - 56);
  let y = 272 + mapH + 34;
  ctx.fillStyle = 'rgba(220,235,245,0.62)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('SPRINT STAMINA (SHIFT)', x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y + 8, HUD_W - 44, 8, 4); ctx.fill();
  ctx.fillStyle = pal.accent;
  roundRect(ctx, x, y + 8, (HUD_W - 44) * run.player.stamina, 8, 4); ctx.fill();
  y += 44;
  drawButton(ctx, buttons, 'hint', x, y, 128, 36, '🧭 Hint −25', false);
  drawButton(ctx, buttons, 'chalk', x + 140, y, 128, 36, '✕ Chalk mark', false);
  y += 48;
  drawButton(ctx, buttons, 'restart', x, y, 128, 36, '↻ New maze', false);
  drawButton(ctx, buttons, 'sound', x + 140, y, 128, 36, '♪ Sound on/off', false);
  y += 58;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(220,235,245,0.66)';
  ctx.font = '500 12.5px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — walk the corridors',
    'Click a corridor — walk there',
    'Shift — sprint · C — chalk mark',
    'Space — compass hint · M — mute',
    'Wisps cost +8s and −150 if they touch you.',
  ];
  for (const line of lines) { ctx.fillText(line, x, y); y += 19; }
  void now;
}

function drawCard(ctx, view, title, lines, buttonLabel, buttons, buttonId) {
  const w = Math.min(560, view.viewW - 60);
  const h = 118 + lines.length * 27 + 64;
  const x = (view.viewW - w) / 2;
  const y = (view.height - h) / 2;
  ctx.fillStyle = 'rgba(6,10,17,0.88)';
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.55)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 40px Georgia, serif';
  ctx.fillText(title, x + w / 2, y + 62);
  ctx.fillStyle = '#eaf3f8';
  ctx.font = '500 16.5px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, x + w / 2, y + 102 + i * 27));
  drawButton(ctx, buttons, buttonId, x + w / 2 - 110, y + h - 58, 220, 42, buttonLabel, true);
}

export function drawGame(ctx, view, run, now) {
  const pal = run.spec.palette;
  layoutCamera(view, run);
  const buttons = [];
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, view.width, view.height);
  drawFloors(ctx, view, run);
  drawChalkAndFlag(ctx, view, run, now);
  drawExitGate(ctx, view, run, now);
  for (const shard of run.shards) drawShard(ctx, view, shard, now);
  drawWalls(ctx, view, run);
  for (const wisp of run.wisps) drawWisp(ctx, view, wisp, now);
  drawPlayer(ctx, view, run, now);
  // Soft darkness at the viewport edges keeps the lantern the centre of attention.
  const px = view.camX + (run.player.x + 0.5) * view.cell;
  const py = view.camY + (run.player.y + 0.5) * view.cell;
  const dark = ctx.createRadialGradient(px, py, view.cell * 2.6, px, py, view.cell * 7.5);
  dark.addColorStop(0, 'rgba(3,6,10,0)');
  dark.addColorStop(1, 'rgba(3,6,10,0.42)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, view.viewW, view.height);
  drawHud(ctx, view, run, now, buttons);
  if (run.message && now < run.messageUntil) {
    ctx.font = '700 19px system-ui, sans-serif';
    const tw = ctx.measureText(run.message).width + 44;
    const x = (view.viewW - tw) / 2;
    ctx.fillStyle = 'rgba(6,10,17,0.85)';
    roundRect(ctx, x, 22, tw, 42, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.5)';
    roundRect(ctx, x, 22, tw, 42, 12); ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(run.message, view.viewW / 2, 50);
  }
  if (run.state === 'title') {
    drawCard(ctx, view, '🏮 Lumen Labyrinth', [
      'Carry the lantern. Gather 3 sun shards ◆◆◆',
      'to unlock the glowing exit gate, then run for its beacon.',
      'Your map fills in as you explore — chalk marks (C) help,',
      'wisps patrol the dark, and every second counts.',
      'WASD / arrows or click a corridor to walk.',
    ], '▶  Begin the run', buttons, 'begin');
  } else if (run.state === 'finished' && run.finishStats) {
    const s = run.finishStats;
    drawCard(ctx, view, '✦ Gate reached! ✦', [
      `Time ${formatTime(s.time)}  ·  par ${formatTime(s.par)}  ·  time bonus +${s.timeBonus}`,
      `Steps ${s.steps}  ·  map filled ${s.explored}%  ·  exploring +${s.exploreBonus}`,
      `Score ${s.score} — the next labyrinth is larger,`,
      'with more wisps in the dark.',
    ], `▶  Level ${run.level + 1}`, buttons, 'next');
  }
  return buttons;
}
