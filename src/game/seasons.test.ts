import { describe, expect, it } from 'vitest';
import { SEASONS, currentSeason, inSeason } from './seasons';
import { THEME_DECOR, emptyDecor, parseDecor, themeAvailable, themeChoices } from './decor';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

describe('seasonal bedroom style', () => {
  it('is Christmas from mid-November to Twelfth Night, across New Year', () => {
    const xmas = SEASONS.find((s) => s.id === 'christmas')!;
    expect(inSeason(xmas, day(2026, 12, 6))).toBe(true);
    expect(inSeason(xmas, day(2026, 11, 15))).toBe(true);
    expect(inSeason(xmas, day(2027, 1, 6))).toBe(true);
    expect(inSeason(xmas, day(2027, 1, 7))).toBe(false);
    expect(inSeason(xmas, day(2026, 11, 14))).toBe(false);
    expect(inSeason(xmas, day(2026, 7, 1))).toBe(false);
  });

  it('offers "Seasonal" only while a season is on', () => {
    const now = themeChoices(day(2026, 12, 6));
    expect(now.at(-1)).toEqual({ id: 'christmas', label: 'Seasonal', season: 'Christmas' });
    expect(themeChoices(day(2026, 7, 1)).map((t) => t.id)).toEqual(['classic', 'princess', 'space']);
    expect(currentSeason(day(2026, 7, 1))).toBeNull();
  });

  it('falls back from a season’s style once it is over', () => {
    expect(themeAvailable('christmas', day(2026, 12, 24))).toBe(true);
    expect(themeAvailable('christmas', day(2027, 3, 1))).toBe(false);
    expect(themeAvailable('space', day(2027, 3, 1))).toBe(true);
    expect(themeAvailable('attic')).toBe(false);
  });

  it('gives every season its own tray and keeps its pieces all year', () => {
    for (const s of SEASONS) expect(THEME_DECOR[s.id]).toHaveLength(6);
    expect(emptyDecor().christmas).toEqual([]);
    const saved = parseDecor(JSON.stringify({ christmas: [{ id: 'a', kind: 'snowman', x: 1, z: 1, yaw: 0 }, { id: 'b', kind: 'rocket', x: 0, z: 0, yaw: 0 }] }));
    expect(saved.christmas.map((p) => p.kind)).toEqual(['snowman']);
  });
});
