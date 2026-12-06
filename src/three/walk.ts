import { heightUnder, type HeightField } from './heightField';

/**
 * Where the player's character can walk: floor that is bare (or only rug-high) for the width
 * of a child, kept clear of the walls. Paths are found on this grid with A*.
 */
export interface WalkGrid {
  x0: number;
  z0: number;
  cell: number;
  cols: number;
  rows: number;
  open: Uint8Array;
}

/** Anything lower than this is stepped over: rugs, the genkan step, mats. */
const STEP = 0.08;

export function makeWalkGrid(f: HeightField, radius: number, margin: number): WalkGrid {
  const { x0, z0, cell, cols, rows } = f;
  const open = new Uint8Array(cols * rows);
  const x1 = x0 + cols * cell;
  const z1 = z0 + rows * cell;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = x0 + (i + 0.5) * cell;
      const z = z0 + (j + 0.5) * cell;
      const inside = x > x0 + margin && x < x1 - margin && z > z0 + margin && z < z1 - margin;
      open[j * cols + i] = inside && heightUnder(f, x, z, radius) < STEP ? 1 : 0;
    }
  return { x0, z0, cell, cols, rows, open };
}

const cellOf = (g: WalkGrid, x: number, z: number): [number, number] => [
  Math.min(g.cols - 1, Math.max(0, Math.floor((x - g.x0) / g.cell))),
  Math.min(g.rows - 1, Math.max(0, Math.floor((z - g.z0) / g.cell))),
];
const centre = (g: WalkGrid, i: number, j: number): [number, number] => [g.x0 + (i + 0.5) * g.cell, g.z0 + (j + 0.5) * g.cell];

export const isOpen = (g: WalkGrid, x: number, z: number) => {
  const [i, j] = cellOf(g, x, z);
  return g.open[j * g.cols + i] === 1;
};

/** The open spot nearest (x, z), searching outward ring by ring; null if none within `reach`. */
export function nearestOpen(g: WalkGrid, x: number, z: number, reach = 3): [number, number] | null {
  const [ci, cj] = cellOf(g, x, z);
  const max = Math.ceil(reach / g.cell);
  let best: [number, number] | null = null;
  let bestD = Infinity;
  for (let r = 0; r <= max; r++) {
    for (let j = cj - r; j <= cj + r; j++)
      for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        if (i < 0 || j < 0 || i >= g.cols || j >= g.rows || !g.open[j * g.cols + i]) continue;
        const [cx, cz] = centre(g, i, j);
        const d = Math.hypot(cx - x, cz - z);
        if (d < bestD) {
          bestD = d;
          best = [cx, cz];
        }
      }
    // Anything found in this ring beats every later ring, give or take a cell.
    if (best && bestD <= (r + 1) * g.cell) return best;
  }
  return best;
}

/** Straight walk from a to b stays on open floor (sampled every half cell). */
export function clearLine(g: WalkGrid, ax: number, az: number, bx: number, bz: number): boolean {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (g.cell * 0.5));
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    if (!isOpen(g, ax + (bx - ax) * t, az + (bz - az) * t)) return false;
  }
  return true;
}

/**
 * Shortest walk from (ax, az) to (bx, bz) as waypoints (the start left out), smoothed so it cuts
 * across open floor rather than zig-zagging cell to cell. `cost(x, z)` adds a penalty for a spot,
 * e.g. to step round things lying on the floor. Null if there is no way through.
 */
export function findPath(
  g: WalkGrid,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cost: (x: number, z: number) => number = () => 0,
): [number, number][] | null {
  const [si, sj] = cellOf(g, ax, az);
  const [gi, gj] = cellOf(g, bx, bz);
  const n = g.cols * g.rows;
  const start = sj * g.cols + si;
  const goal = gj * g.cols + gi;
  if (!g.open[goal]) return null;
  const gScore = new Float32Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const extra = new Float32Array(n).fill(-1);
  const h = (k: number) => Math.hypot((k % g.cols) - gi, Math.floor(k / g.cols) - gj);
  // A small binary heap of [f, cell].
  const heap: [number, number][] = [];
  const push = (f: number, k: number) => {
    heap.push([f, k]);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (heap[p][0] <= heap[c][0]) break;
      [heap[p], heap[c]] = [heap[c], heap[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = c * 2 + 1;
        const r = l + 1;
        let m = c;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c], heap[m]];
        c = m;
      }
    }
    return top;
  };
  gScore[start] = 0;
  push(h(start), start);
  while (heap.length) {
    const [, k] = pop();
    if (closed[k]) continue;
    if (k === goal) break;
    closed[k] = 1;
    const i = k % g.cols;
    const j = Math.floor(k / g.cols);
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= g.cols || nj >= g.rows) continue;
        const nk = nj * g.cols + ni;
        // The start cell may be closed off (standing at a table's edge); every other step must be open.
        if (!g.open[nk] || closed[nk]) continue;
        // No cutting corners past furniture.
        if (di && dj && (!g.open[j * g.cols + ni] || !g.open[nj * g.cols + i])) continue;
        if (extra[nk] < 0) extra[nk] = cost(...centre(g, ni, nj));
        const step = (di && dj ? Math.SQRT2 : 1) + extra[nk];
        const t = gScore[k] + step;
        if (t < gScore[nk]) {
          gScore[nk] = t;
          from[nk] = k;
          push(t + h(nk), nk);
        }
      }
  }
  if (start !== goal && from[goal] < 0) return null;
  const cells: [number, number][] = [];
  for (let k = goal; k !== start && k >= 0; k = from[k]) cells.push(centre(g, k % g.cols, Math.floor(k / g.cols)));
  cells.reverse();
  cells[cells.length - 1] = [bx, bz];
  // String-pull: from each point, jump to the furthest one still in a straight, open line.
  const out: [number, number][] = [];
  let [px, pz] = [ax, az];
  let idx = 0;
  while (idx < cells.length) {
    let far = idx;
    for (let k = cells.length - 1; k > idx; k--)
      if (clearLine(g, px, pz, cells[k][0], cells[k][1])) {
        far = k;
        break;
      }
    out.push(cells[far]);
    [px, pz] = cells[far];
    idx = far + 1;
  }
  return out;
}
