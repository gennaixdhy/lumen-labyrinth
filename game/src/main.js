// Lumen Labyrinth entry point: input (keyboard + mouse), the frame loop,
// level flow, and deterministic screenshot stagings (?shot=cover|title|deep|finish).

import { createRun, updateRun, steer, walkTo, toggleChalk, compassHint, revealAround, finishRun } from './world.js';
import { findPath } from './maze.js';
import { drawGame, makeView, screenToCell } from './render.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed') ?? 20261212);

let run = createRun(1, baseSeed);
let totalScore = 0;
let buttons = [];
const keys = new Set();
const view = makeView(innerWidth, innerHeight);

function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  view.width = innerWidth;
  view.height = innerHeight;
}
addEventListener('resize', resize);
resize();

function say(text, seconds = 2.6) {
  run.message = text;
  run.messageUntil = performance.now() / 1000 + seconds;
  status.textContent = text;
}

const events = {
  onStep() { sfx.footstep(); },
  onShard(held) {
    sfx.shardChime(held - 1);
    say(held >= 3 ? 'All 3 shards — the gate is open!' : `Sun shard ${held} of 3  ◆  +300`);
  },
  onGateOpen() { sfx.gateOpens(); },
  onLockedGate() { sfx.bump(); say('The gate is locked — it needs 3 sun shards ◆'); },
  onWispHit() { sfx.wispSting(); say('A wisp touched you! +8s, −150'); },
  onFinish(stats) {
    sfx.finishFanfare();
    totalScore += stats.score;
    status.textContent = `Level complete. Time ${Math.round(stats.time)} seconds, score ${stats.score}.`;
  },
};

function begin() {
  sfx.ensureAudio();
  if (run.state === 'title') {
    run.state = 'playing';
    revealAround(run);
    say('Find 3 sun shards ◆◆◆, then run for the beacon');
  }
}

function nextLevel() {
  sfx.ensureAudio();
  run = createRun(run.level + 1, baseSeed + run.level * 131);
  run.state = 'playing';
  revealAround(run);
  say(`Level ${run.level} — ${run.spec.palette.name}`);
}

function newMaze() {
  sfx.ensureAudio();
  run = createRun(run.level, Math.floor(Math.random() * 1e9));
  run.state = 'playing';
  revealAround(run);
  say('A fresh labyrinth, same lantern');
}

function pressButton(id) {
  if (id === 'begin') begin();
  else if (id === 'next') nextLevel();
  else if (id === 'restart') newMaze();
  else if (id === 'hint' && run.state === 'playing') { compassHint(run, performance.now() / 1000); sfx.chalkTick(); }
  else if (id === 'chalk' && run.state === 'playing') { toggleChalk(run); sfx.chalkTick(); }
  else if (id === 'sound') { sfx.ensureAudio(); say(sfx.toggleMute() ? 'Sound off' : 'Sound on', 1.2); }
}

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

addEventListener('keydown', (e) => {
  sfx.ensureAudio();
  if (KEY_DIRS[e.code]) {
    e.preventDefault();
    keys.add(e.code);
    if (run.state === 'title') begin();
    const [dx, dy] = KEY_DIRS[e.code];
    if (run.state === 'playing' && !steer(run, dx, dy)) sfx.bump();
  } else if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    if (run.state === 'title') begin();
    else if (run.state === 'finished') nextLevel();
    else if (e.code === 'Space') { compassHint(run, performance.now() / 1000); sfx.chalkTick(); }
  } else if (e.code === 'KeyC' && run.state === 'playing') {
    toggleChalk(run); sfx.chalkTick();
  } else if (e.code === 'KeyM') {
    pressButton('sound');
  } else if (e.code === 'KeyR') {
    newMaze();
  }
  run.sprinting = e.shiftKey;
});
addEventListener('keyup', (e) => {
  keys.delete(e.code);
  run.sprinting = e.shiftKey;
});

canvas.addEventListener('pointerdown', (e) => {
  sfx.ensureAudio();
  const hit = buttons.find((b) => e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h);
  if (hit) { pressButton(hit.id); return; }
  if (run.state === 'title') { begin(); return; }
  if (run.state !== 'playing') return;
  const cell = screenToCell(view, run, e.clientX, e.clientY);
  if (!cell) return;
  if (e.button === 2) { toggleChalk(run); sfx.chalkTick(); return; }
  if (walkTo(run, cell)) sfx.chalkTick();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Held keys keep steering at each junction, so holding → walks a whole corridor.
function heldSteering() {
  if (run.state !== 'playing' || run.player.target) return;
  for (const code of keys) {
    const [dx, dy] = KEY_DIRS[code];
    if (steer(run, dx, dy)) return;
  }
}

// --- Screenshot stagings: real game state, walked along real paths, so the
// screenshots show the game exactly as it plays. ---
function walkReveal(cells) {
  for (const cell of cells) {
    run.player.cell = cell;
    run.player.x = cell.x;
    run.player.y = cell.y;
    revealAround(run);
  }
}

function stageShot(name) {
  if (name === 'title') {
    run = createRun(1, baseSeed);
    walkReveal(findPath(run.maze, run.start, run.exit).slice(0, 7));
    run.player.cell = run.start; run.player.x = run.start.x; run.player.y = run.start.y;
    return;
  }
  if (name === 'deep') {
    run = createRun(3, baseSeed + 7);
    run.state = 'playing';
    const path = findPath(run.maze, run.start, run.shards[0].cell);
    walkReveal(path);
    run.shards[0].taken = true;
    run.score = 300; run.time = 96; run.steps = path.length + 14;
    run.chalk.add(path[Math.floor(path.length / 3)]);
    run.chalk.add(path[Math.floor(path.length / 2)]);
    say('Sun shard 1 of 3  ◆  +300', 30);
    return;
  }
  if (name === 'finish') {
    run = createRun(2, baseSeed + 3);
    run.state = 'playing';
    for (const shard of run.shards) {
      walkReveal(findPath(run.maze, run.player.cell, shard.cell));
      shard.taken = true;
    }
    const home = findPath(run.maze, run.player.cell, run.exit);
    walkReveal(home);
    run.time = 88; run.steps = 141; run.score = 900;
    finishRun(run, {});
    return;
  }
  // cover: mid-run, two shards in hand, map half filled, hint arrow showing.
  run = createRun(1, baseSeed);
  run.state = 'playing';
  const toShard = findPath(run.maze, run.start, run.shards[0].cell);
  walkReveal(toShard);
  run.shards[0].taken = true;
  const onward = findPath(run.maze, run.player.cell, run.shards[1].cell);
  walkReveal(onward.slice(0, Math.floor(onward.length * 0.72)));
  run.shards[1].taken = true;
  run.score = 600; run.time = 47; run.steps = toShard.length + Math.floor(onward.length * 0.72);
  run.chalk.add(toShard[Math.floor(toShard.length / 2)]);
  walkTo(run, run.shards[2].cell);
  run.player.path = run.player.path.slice(0, 0);
  run.destination = run.shards[2].cell;
  compassHint(run, performance.now() / 1000 + 20);
  run.score = 600;
  say('Sun shard 2 of 3  ◆  the gate still needs one more', 30);
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else revealAround(run);

let last = performance.now() / 1000;
function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - last);
  last = now;
  heldSteering();
  updateRun(run, dt, now, events);
  buttons = drawGame(ctx, view, run, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
