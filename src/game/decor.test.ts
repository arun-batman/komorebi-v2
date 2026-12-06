import { describe, expect, it } from 'vitest';
import { BEDROOM_SLOTS, MAX_DECOR, THEME_DECOR, findSpot, parseDecor, sameDecor, type DecorPiece } from './decor';

const piece = (id: string, kind: DecorPiece['kind'] = 'rocket', x = 0, z = 0): DecorPiece => ({ id, kind, x, z, yaw: 0 });

describe('decor', () => {
  it('offers six different decorations for each style', () => {
    const all = Object.values(THEME_DECOR).flat().map((d) => d.kind);
    for (const list of Object.values(THEME_DECOR)) expect(list).toHaveLength(6);
    expect(new Set(all).size).toBe(all.length);
  });

  it('reads a good save back', () => {
    const d = parseDecor(JSON.stringify({ space: [piece('a', 'rocket', 1, 1)], classic: [piece('b', 'bonsai', -1, 0.5)] }));
    expect(d.space).toEqual([piece('a', 'rocket', 1, 1)]);
    expect(d.classic).toHaveLength(1);
    expect(d.princess).toEqual([]);
  });

  it('drops broken, foreign, duplicate and out-of-room pieces', () => {
    const d = parseDecor(
      JSON.stringify({
        space: [piece('a'), piece('a'), piece('c', 'castle'), { id: 'd', kind: 'ufo', x: 'no', z: 0, yaw: 0 }, piece('e', 'ufo', 9, 0)],
        attic: [piece('f')],
      }),
    );
    expect(d.space.map((p) => p.id)).toEqual(['a']);
    expect(parseDecor('{not json').space).toEqual([]);
  });

  it('keeps at most MAX_DECOR pieces a style', () => {
    const many = Array.from({ length: MAX_DECOR + 5 }, (_, i) => piece(`p${i}`, 'rocket', 0, 0));
    expect(parseDecor(JSON.stringify({ space: many })).space).toHaveLength(MAX_DECOR);
  });

  it('compares piece lists', () => {
    expect(sameDecor([piece('a')], [piece('a')])).toBe(true);
    expect(sameDecor([piece('a')], [{ ...piece('a'), yaw: 1 }])).toBe(false);
    expect(sameDecor([], [piece('a')])).toBe(false);
  });

  it('finds the nearest free spot', () => {
    expect(findSpot(0, 0, () => true)).toEqual([0, 0]);
    const spot = findSpot(0, 0, (x) => x > 0.3)!;
    expect(spot[0]).toBeGreaterThan(0.3);
    expect(Math.hypot(spot[0], spot[1])).toBeLessThan(0.5);
    expect(findSpot(0, 0, () => false)).toBeNull();
  });

  it('knows where the bedroom things go', () => {
    expect(BEDROOM_SLOTS.length).toBeGreaterThanOrEqual(8);
  });
});
