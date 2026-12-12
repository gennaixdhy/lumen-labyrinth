// Game state for Lumen Labyrinth: levels, the lantern-bearer, sun shards,
// patrolling wisps, chalk marks, exploration fog, timing and scoring.

import { generateMaze, findPath, farthestCell, spreadCells, openNeighbours, mulberry32 } from './maze.js';

export const PALETTES = [
  { name: 'The Sunken Archive', floor: '#10202b', floorAlt: '#132734', wall: '#2e6f7e', wallTop: '#57b6c4', glow: '#ffd98a', accent: '#7fe7d2', bg: '#070d14' },
  { name: 'The Violet Crypt', floor: '#1b1430', floorAlt: '#211a3d', wall: '#5b4396', wallTop: '#9a7fe0', glow: '#ffe3a3', accent: '#c4a8ff', bg: '#0b0817' },
  { name: 'The Ember Deep', floor: '#2a140f', floorAlt: '#341a12', wall: '#8a4630', wallTop: '#e08a5a', glow: '#ffe9b0', accent: '#ffb37f', bg: '#140806' },
  { name: 'The Moss Reliquary', floor: '#12240f', floorAlt: '#17300f', wall: '#3f7a34', wallTop: '#7fc45e', glow: '#fff3b0', accent: '#b8f07f', bg: '#081106' },
];

export function levelSpec(level) {
  return {
    cols: Math.min(15 + (level - 1) * 4, 31),
    rows: Math.min(11 + (level - 1) * 2, 21),
    wisps: Math.min(1 + level - 1, 5),
    wispSpeed: 1.9 + level * 0.35,
    parSeconds: 75 + level * 45,
    palette: PALETTES[(level - 1) % PALETTES.length],
  };
}

export function createRun(level, seed) {
  const spec = levelSpec(level);
  const rng = mulberry32(seed);
  const maze = generateMaze(spec.cols, spec.rows, rng);
  const start = maze.at(0, spec.rows - 1);
  const { cell: exit } = farthestCell(maze, start);
  const shardCells = spreadCells(maze, start, 3, rng, Math.floor(spec.cols * 0.55))
    .filter((c) => c !== exit);
  while (shardCells.length < 3) shardCells.push(maze.at(spec.cols - 1, 0));
  const wispCells = spreadCells(maze, start, spec.wisps, rng, Math.floor(spec.cols * 0.7));
  return {
    level, seed, spec, maze, start, exit,
    shards: shardCells.map((cell) => ({ cell, taken: false, bob: rng() * 6.28 })),
    player: {
      cell: start, x: start.x, y: start.y, dirX: 1, dirY: 0,
      target: null, path: [], speed: 5.4, stamina: 1, invulnerable: 0, moving: false,
    },
    wisps: wispCells.map((cell, i) => ({
      cell, x: cell.x, y: cell.y, target: null, path: [],
      speed: spec.wispSpeed * (0.9 + i * 0.12), phase: rng() * 6.28, rng: mulberry32(seed + 977 * (i + 1)),
    })),
    explored: new Set(),
    chalk: new Set(),
    time: 0, steps: 0, score: 0, penaltySeconds: 0,
    state: 'title', // title | playing | finished
    message: '', messageUntil: 0,
    hintUntil: 0, hintTarget: null,
    finishStats: null,
    rng,
  };
}

export function shardsHeld(run) {
  return run.shards.filter((s) => s.taken).length;
}

export function gateOpen(run) {
  return shardsHeld(run) >= run.shards.length;
}

export function exploredPercent(run) {
  return Math.round((run.explored.size / (run.maze.cols * run.maze.rows)) * 100);
}

// The lantern reveals cells within a soft radius; the map fills as you walk.
export function revealAround(run, radius = 2.7) {
  const { x, y } = run.player;
  const r = Math.ceil(radius);
  for (let cy = Math.floor(y) - r; cy <= Math.floor(y) + r; cy++) {
    for (let cx = Math.floor(x) - r; cx <= Math.floor(x) + r; cx++) {
      const cell = run.maze.at(cx, cy);
      if (cell && Math.hypot(cx - x, cy - y) <= radius) run.explored.add(cell);
    }
  }
}

function moveAlongPath(entity, dt, onArrive) {
  if (!entity.target) {
    if (!entity.path.length) { entity.moving = false; return; }
    entity.target = entity.path.shift();
  }
  const dx = entity.target.x - entity.x;
  const dy = entity.target.y - entity.y;
  const dist = Math.hypot(dx, dy);
  const step = entity.speed * dt;
  entity.moving = true;
  if (dist <= step) {
    entity.x = entity.target.x;
    entity.y = entity.target.y;
    entity.cell = entity.target;
    entity.target = null;
    if (onArrive) onArrive(entity.cell);
  } else {
    entity.x += (dx / dist) * step;
    entity.y += (dy / dist) * step;
    entity.dirX = dx / dist;
    entity.dirY = dy / dist;
  }
}

// Keyboard steering: head for the neighbouring cell in that direction if open.
// Holding a direction queues the turn, so corners feel responsive, not sticky.
export function steer(run, dx, dy) {
  const p = run.player;
  p.path = [];
  const from = p.target ?? p.cell;
  // Allow an instant reverse mid-corridor.
  if (p.target && Math.sign(p.target.x - p.x) === -dx && Math.sign(p.target.y - p.y) === -dy) {
    const back = p.cell;
    p.target = null;
    p.path = [back];
    return true;
  }
  const next = run.maze.at(from.x + dx, from.y + dy);
  const wall = dx === 1 ? 'e' : dx === -1 ? 'w' : dy === 1 ? 's' : 'n';
  if (next && !from[wall]) {
    if (!p.target) p.target = next;
    else if (p.target !== next) p.path = [next];
    return true;
  }
  return false;
}

// Mouse steering: click a corridor and the lantern-bearer walks the shortest
// open route there; the destination flag shows where you asked to go.
export function walkTo(run, cell) {
  const from = run.player.target ?? run.player.cell;
  const path = findPath(run.maze, from, cell);
  if (!path) return false;
  run.player.path = path;
  run.destination = cell;
  return true;
}

export function toggleChalk(run) {
  const cell = run.player.cell;
  if (run.chalk.has(cell)) run.chalk.delete(cell);
  else run.chalk.add(cell);
  return run.chalk.has(cell);
}

// A compass pulse: an arrow to the nearest remaining shard (or the gate once
// it is open) for a few seconds, at a small score cost.
export function compassHint(run, now) {
  const open = run.shards.filter((s) => !s.taken);
  run.hintTarget = open.length
    ? open.sort((a, b) =>
        Math.hypot(a.cell.x - run.player.x, a.cell.y - run.player.y) -
        Math.hypot(b.cell.x - run.player.x, b.cell.y - run.player.y))[0].cell
    : run.exit;
  run.hintUntil = now + 3.2;
  run.score = Math.max(0, run.score - 25);
}

function wispChooseRoute(run, wisp) {
  const neighbours = openNeighbours(run.maze, wisp.cell);
  if (!neighbours.length) return;
  // Wisps drift, but lean toward the lantern when it is near: wrong turns cost.
  const nearPlayer = Math.hypot(wisp.x - run.player.x, wisp.y - run.player.y) < 5;
  if (nearPlayer && wisp.rng() < 0.72) {
    const path = findPath(run.maze, wisp.cell, run.player.cell);
    if (path && path.length) { wisp.path = path.slice(0, 4); return; }
  }
  const goal = run.maze.at(
    Math.floor(wisp.rng() * run.maze.cols),
    Math.floor(wisp.rng() * run.maze.rows),
  );
  const path = findPath(run.maze, wisp.cell, goal);
  wisp.path = path ? path.slice(0, 9) : [neighbours[0]];
}

export function updateRun(run, dt, now, events) {
  if (run.state !== 'playing') return;
  run.time += dt;
  const p = run.player;
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  const sprinting = run.sprinting && p.stamina > 0.02 && p.moving;
  p.speed = sprinting ? 8.4 : 5.4;
  p.stamina = Math.max(0, Math.min(1, p.stamina + (sprinting ? -dt * 0.38 : dt * 0.22)));

  const before = p.cell;
  moveAlongPath(p, dt, (cell) => {
    run.steps++;
    events.onStep?.(cell);
    for (const shard of run.shards) {
      if (!shard.taken && shard.cell === cell) {
        shard.taken = true;
        run.score += 300;
        events.onShard?.(shardsHeld(run));
        if (gateOpen(run)) events.onGateOpen?.();
      }
    }
    if (cell === run.exit) {
      if (gateOpen(run)) finishRun(run, events);
      else events.onLockedGate?.();
    }
  });
  if (p.cell !== before) revealAround(run);
  if (!p.target && !p.path.length) run.destination = null;

  for (const wisp of run.wisps) {
    if (!wisp.target && !wisp.path.length) wispChooseRoute(run, wisp);
    moveAlongPath(wisp, dt, null);
    const touching = Math.hypot(wisp.x - p.x, wisp.y - p.y) < 0.55;
    if (touching && p.invulnerable <= 0) {
      p.invulnerable = 2.2;
      run.penaltySeconds += 8;
      run.score = Math.max(0, run.score - 150);
      // The wisp is banished to a far corner, so one mistake is not a death spiral.
      const far = spreadCells(run.maze, p.cell, 1, wisp.rng, run.maze.cols)[0] ?? run.exit;
      wisp.cell = far; wisp.x = far.x; wisp.y = far.y; wisp.target = null; wisp.path = [];
      events.onWispHit?.();
    }
  }
}

export function finishRun(run, events) {
  run.state = 'finished';
  const totalTime = run.time + run.penaltySeconds;
  const timeBonus = Math.max(0, Math.round((run.spec.parSeconds - totalTime) * 10));
  const exploreBonus = exploredPercent(run) * 2;
  run.score += 1000 + timeBonus + exploreBonus;
  run.finishStats = {
    time: totalTime, steps: run.steps, explored: exploredPercent(run),
    timeBonus, exploreBonus, score: run.score, par: run.spec.parSeconds,
  };
  events.onFinish?.(run.finishStats);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
