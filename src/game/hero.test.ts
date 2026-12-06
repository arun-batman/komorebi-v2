import { describe, expect, it } from 'vitest';
import { parseHero } from './hero';

describe('the chosen hero', () => {
  it('reads back a saved choice and ignores anything else', () => {
    expect(parseHero('boy')).toBe('boy');
    expect(parseHero('girl')).toBe('girl');
    expect(parseHero(null)).toBeNull();
    expect(parseHero('dragon')).toBeNull();
  });
});
