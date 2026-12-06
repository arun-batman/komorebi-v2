/**
 * A top-down map of how tall the furniture is across the room floor, so a carried thing can
 * ride over a bed or a table instead of passing through it.
 */
export interface HeightField {
  x0: number;
  z0: number;
  cell: number;
  cols: number;
  rows: number;
  h: Float32Array;
}

/** Samples `top(x, z)` (the highest surface at that spot, 0 for bare floor) at each cell centre. */
export function makeHeightField(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  cell: number,
  top: (x: number, z: number) => number,
): HeightField {
  const cols = Math.max(1, Math.ceil((x1 - x0) / cell));
  const rows = Math.max(1, Math.ceil((z1 - z0) / cell));
  const h = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) h[j * cols + i] = Math.max(0, top(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell));
  return { x0, z0, cell, cols, rows, h };
}

/** The tallest surface anywhere within `r` of (x, z): what a thing that wide must clear. */
export function heightUnder(f: HeightField, x: number, z: number, r: number): number {
  const i0 = Math.max(0, Math.floor((x - r - f.x0) / f.cell));
  const i1 = Math.min(f.cols - 1, Math.floor((x + r - f.x0) / f.cell));
  const j0 = Math.max(0, Math.floor((z - r - f.z0) / f.cell));
  const j1 = Math.min(f.rows - 1, Math.floor((z + r - f.z0) / f.cell));
  let top = 0;
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const cx = f.x0 + (i + 0.5) * f.cell;
      const cz = f.z0 + (j + 0.5) * f.cell;
      // Round footprint: skip cell centres outside the circle (plus half a cell of slack).
      if (Math.hypot(cx - x, cz - z) > r + f.cell * 0.71) continue;
      top = Math.max(top, f.h[j * f.cols + i]);
    }
  return top;
}

/** Lowest and highest surface within `r` of (x, z): equal when a thing that wide sits level. */
export function heightRange(f: HeightField, x: number, z: number, r: number): [number, number] {
  const i0 = Math.max(0, Math.floor((x - r - f.x0) / f.cell));
  const i1 = Math.min(f.cols - 1, Math.floor((x + r - f.x0) / f.cell));
  const j0 = Math.max(0, Math.floor((z - r - f.z0) / f.cell));
  const j1 = Math.min(f.rows - 1, Math.floor((z + r - f.z0) / f.cell));
  let lo = Infinity;
  let hi = 0;
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const cx = f.x0 + (i + 0.5) * f.cell;
      const cz = f.z0 + (j + 0.5) * f.cell;
      if (Math.hypot(cx - x, cz - z) > r) continue;
      const v = f.h[j * f.cols + i];
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  return lo === Infinity ? [heightUnder(f, x, z, 0), heightUnder(f, x, z, 0)] : [lo, hi];
}
