// Maze generation and pathfinding for Lumen Labyrinth.
// A maze is a grid of cells; each cell knows which of its four walls stand.
// Generation is a randomized depth-first carve (recursive backtracker), then a
// few extra walls are knocked down so the maze has loops worth choosing between.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(cols, rows, rng, loopChance = 0.07) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, n: true, e: true, s: true, w: true, visited: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);
  const stack = [at(0, 0)];
  stack[0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.visited);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur[d.wall] = false;
    next[d.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  // Knock down a few interior walls: loops make route choice (and fleeing) real.
  for (const cell of cells) {
    for (const d of DIRS) {
      const next = at(cell.x + d.dx, cell.y + d.dy);
      if (next && cell[d.wall] && rng() < loopChance) {
        cell[d.wall] = false;
        next[d.opposite] = false;
      }
    }
  }
  return { cols, rows, cells, at };
}

export function openNeighbours(maze, cell) {
  const out = [];
  for (const d of DIRS) {
    if (cell[d.wall]) continue;
    const next = maze.at(cell.x + d.dx, cell.y + d.dy);
    if (next) out.push(next);
  }
  return out;
}

// Breadth-first distances from one cell to every reachable cell.
export function distanceMap(maze, from) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const next of openNeighbours(maze, cur)) {
      if (!dist.has(next)) { dist.set(next, dist.get(cur) + 1); queue.push(next); }
    }
  }
  return dist;
}

// Shortest open path between two cells, as a list of cells (start excluded).
export function findPath(maze, from, to) {
  if (from === to) return [];
  const parent = new Map([[from, null]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    if (cur === to) break;
    for (const next of openNeighbours(maze, cur)) {
      if (!parent.has(next)) { parent.set(next, cur); queue.push(next); }
    }
  }
  if (!parent.has(to)) return null;
  const path = [];
  for (let cur = to; cur && cur !== from; cur = parent.get(cur)) path.push(cur);
  return path.reverse();
}

// The farthest cell from `from`, and cells at least `minDist` away spread apart:
// used to place the exit and the sun shards where finding them is a real detour.
export function farthestCell(maze, from) {
  const dist = distanceMap(maze, from);
  let best = from;
  for (const [cell, d] of dist) if (d > dist.get(best)) best = cell;
  return { cell: best, dist };
}

export function spreadCells(maze, from, count, rng, minDist) {
  const dist = distanceMap(maze, from);
  const pool = [...dist.entries()]
    .filter(([, d]) => d >= minDist)
    .map(([cell]) => cell)
    .sort(() => rng() - 0.5);
  const picked = [];
  for (const cell of pool) {
    if (picked.length >= count) break;
    if (picked.every((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) >= 5)) picked.push(cell);
  }
  for (const cell of pool) {
    if (picked.length >= count) break;
    if (!picked.includes(cell)) picked.push(cell);
  }
  return picked;
}
