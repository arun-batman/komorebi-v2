import { describe, expect, it } from 'vitest';
import { makeHeightField } from './heightField';
import { clearLine, findPath, makeWalkGrid, nearestOpen } from './walk';

// A 4 x 4 m room with a table (0.7 m tall) across the middle, leaving a gap on the right.
const table = (x: number, z: number) => (Math.abs(z) < 0.3 && x < 1.0 ? 0.7 : 0);
const f = makeHeightField(-2, -2, 2, 2, 0.1, table);
const g = makeWalkGrid(f, 0.15, 0.2);

describe('walking round the furniture', () => {
  it('goes round the table, not through it', () => {
    const path = findPath(g, -1, -1.2, -1, 1.2)!;
    expect(path).not.toBeNull();
    expect(path.at(-1)).toEqual([-1, 1.2]);
    // Every leg of the walk stays on open floor, so it must pass the gap on the right.
    let [x, z] = [-1, -1.2];
    for (const [nx, nz] of path) {
      expect(clearLine(g, x, z, nx, nz)).toBe(true);
      [x, z] = [nx, nz];
    }
    expect(Math.max(...path.map(([px]) => px))).toBeGreaterThan(1.0);
  });

  it('walks straight across open floor', () => {
    expect(findPath(g, -1, 1.2, 1, 1.2)).toEqual([[1, 1.2]]);
  });

  it('finds the nearest floor beside a table', () => {
    const [x, z] = nearestOpen(g, -0.5, 0)!;
    expect(x).toBeCloseTo(-0.5, 1);
    expect(Math.abs(z)).toBeGreaterThan(0.3);
  });

  it('has no way into a spot shut in by furniture', () => {
    expect(findPath(g, -1, -1.2, -0.5, 0)).toBeNull();
  });
});
