import type { DecorDef } from './decor';

/**
 * Seasonal bedroom styles. Dress the bedroom offers a "Seasonal" style whose look and tray
 * change with the time of year: whichever season below is on today.
 *
 * To add a season (say spring): add its id to SeasonId, an entry to SEASONS with its dates and
 * tray, its decorations' kinds to DecorKind (game/decor.ts) and their models to makeDecor
 * (three/decor.ts), and its room colours to BEDROOM_LOOKS (three/furniture.ts). The type
 * checker points at every place that still needs it.
 */
export type SeasonId = 'christmas';

/** A day of the year: month 1-12, day 1-31. */
type MonthDay = [month: number, day: number];

export interface Season {
  id: SeasonId;
  /** What the season is called, e.g. under "Seasonal" on the style chip. */
  name: string;
  /** First and last day it is on, inclusive; may run across New Year. */
  from: MonthDay;
  to: MonthDay;
  /** What the tray offers, in tray order. */
  decor: DecorDef[];
}

export const SEASONS: Season[] = [
  {
    id: 'christmas',
    name: 'Christmas',
    from: [11, 15],
    to: [1, 6],
    decor: [
      { kind: 'xmastree', name: 'Christmas tree' },
      { kind: 'snowman', name: 'Snowman' },
      { kind: 'presents', name: 'Presents' },
      { kind: 'reindeer', name: 'Reindeer' },
      { kind: 'gingerbread', name: 'Gingerbread house' },
      { kind: 'candycane', name: 'Candy cane' },
    ],
  },
];

const dayOfYear = ([m, d]: MonthDay) => m * 100 + d;

/** Whether the season is on that day (seasons may wrap round New Year). */
export function inSeason(s: Season, date: Date): boolean {
  const today = dayOfYear([date.getMonth() + 1, date.getDate()]);
  const a = dayOfYear(s.from);
  const b = dayOfYear(s.to);
  return a <= b ? today >= a && today <= b : today >= a || today <= b;
}

/** The season on today, if any; the Seasonal style only shows while one is. */
export function currentSeason(date: Date = new Date()): Season | null {
  return SEASONS.find((s) => inSeason(s, date)) ?? null;
}

export const isSeasonId = (v: unknown): v is SeasonId => SEASONS.some((s) => s.id === v);
