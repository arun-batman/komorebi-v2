import { describe, expect, it } from 'vitest';
import { heightRange, heightUnder, makeHeightField } from './heightField';

// A 4 × 2 m floor with a 0.6 m tall bed covering x 1..2 and a 0.9 m table at x -1.5..-1.
const top = (x: number) => (x > 1 && x < 2 ? 0.6 : x > -1.5 && x < -1 ? 0.9 : 0);
const field = makeHeightField(-2, -1, 2, 1, 0.1, top);

describe('height field', () => {
  it('reads bare floor as 0 and furniture as its top', () => {
    expect(heightUnder(field, 0, 0, 0.05)).toBe(0);
    expect(heightUnder(field, 1.5, 0, 0.05)).toBeCloseTo(0.6);
    expect(heightUnder(field, -1.25, 0.5, 0.05)).toBeCloseTo(0.9);
  });

  it('counts furniture under any part of a wide thing', () => {
    // Centre over bare floor, but its edge overlaps the bed.
    expect(heightUnder(field, 0.8, 0, 0.3)).toBeCloseTo(0.6);
    expect(heightUnder(field, 0.4, 0, 0.3)).toBe(0);
  });

  it('stays inside the map at the edges', () => {
    expect(heightUnder(field, -5, 5, 0.5)).toBe(0);
    expect(heightUnder(field, 1.99, 0.99, 1)).toBeCloseTo(0.6);
  });

  it('tells a level spot from one hanging over an edge', () => {
    expect(heightRange(field, 1.5, 0, 0.3)).toEqual([expect.closeTo(0.6), expect.closeTo(0.6)]);
    const [lo, hi] = heightRange(field, 1.05, 0, 0.3);
    expect(lo).toBe(0);
    expect(hi).toBeCloseTo(0.6);
  });
});
