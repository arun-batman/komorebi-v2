import { describe, expect, it } from 'vitest';
import { isTimed, parseAge, parseHero } from './hero';

describe('the chosen hero', () => {
  it('reads back a saved choice and ignores anything else', () => {
    expect(parseHero('boy')).toBe('boy');
    expect(parseHero('girl')).toBe('girl');
    expect(parseHero(null)).toBeNull();
    expect(parseHero('dragon')).toBeNull();
  });
});

describe('the player’s age', () => {
  it('takes whole numbers from 3 to 100 only', () => {
    expect(parseAge('3')).toBe(3);
    expect(parseAge(' 42 ')).toBe(42);
    expect(parseAge('100')).toBe(100);
    for (const bad of ['2', '0', '101', '-5', '4.5', '', 'abc', '1e2', null, undefined]) expect(parseAge(bad)).toBeNull();
  });

  it('runs the clock from age 6', () => {
    expect([3, 4, 5].map(isTimed)).toEqual([false, false, false]);
    expect([6, 7, 100].map(isTimed)).toEqual([true, true, true]);
  });
});
