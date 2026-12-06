import { LEVELS, LEVEL_ITEMS, ROOM_ORDER, ROOM_SECONDS, type Level, type RoomId } from './rooms';

/** Things put back house-wide (on the current level) that open the first reward. */
export const REWARD_AT = 10;

export interface Progress {
  /** The level being played. */
  level: Level;
  /** Rooms tidied in time, per level. A room only counts once it is finished before the clock runs out. */
  cleared: Record<Level, RoomId[]>;
  /** Highest level whose whole house has been tidied (0 = none yet). */
  best: 0 | Level;
  /** The dogs have danced for this level's finished house. */
  celebrated: Record<Level, boolean>;
  /** Best stars per tidy room, per level (faster tidying earns more). */
  stars: Record<Level, Partial<Record<RoomId, Stars>>>;
}

export type Stars = 1 | 2 | 3;

/** 3 stars inside 40 s, 2 inside 80 s, 1 for beating the clock at all. */
export function starsFor(seconds: number): Stars {
  if (seconds <= ROOM_SECONDS / 3) return 3;
  if (seconds <= (ROOM_SECONDS * 2) / 3) return 2;
  return 1;
}

export type RewardId = 'tatsu' | 'dress' | 'koro';

export type RoomPrompt =
  /** Room still to tidy on this level. */
  | { kind: 'none' }
  /** This room is tidy, others still have work: one button per unfinished room (+ reward once open). */
  | { kind: 'roomDone'; rooms: RoomId[]; reward: boolean }
  /** Whole house is tidy on this level. */
  | { kind: 'houseDone'; next: Level | null };

export function emptyProgress(): Progress {
  return {
    level: 1,
    cleared: { 1: [], 2: [], 3: [] },
    best: 0,
    celebrated: { 1: false, 2: false, 3: false },
    stars: { 1: {}, 2: {}, 3: {} },
  };
}

/**
 * Marks a room tidy on the current level, keeping its best stars for the time taken.
 * Finishing the last room raises `best`.
 */
export function clearRoom(p: Progress, room: RoomId, seconds = 0): Progress {
  const done = p.cleared[p.level];
  const had = p.stars[p.level][room] ?? 0;
  const earned = starsFor(seconds);
  const stars = earned > had ? { ...p.stars, [p.level]: { ...p.stars[p.level], [room]: earned } } : p.stars;
  if (done.includes(room)) return stars === p.stars ? p : { ...p, stars };
  const next: Progress = { ...p, stars, cleared: { ...p.cleared, [p.level]: [...done, room] } };
  if (isHouseDone(next) && next.best < p.level) next.best = p.level;
  return next;
}

export const isRoomDone = (p: Progress, room: RoomId) => p.cleared[p.level].includes(room);
export const isHouseDone = (p: Progress) => ROOM_ORDER.every((r) => isRoomDone(p, r));
export const totalPlaced = (p: Progress) => p.cleared[p.level].length * LEVEL_ITEMS[p.level];
export const hasStarted = (p: Progress) => p.best > 0 || LEVELS.some((l) => p.cleared[l].length > 0);
export const isLevelOpen = (p: Progress, level: Level) => level === 1 || p.best >= level - 1;
export const isLevelDone = (p: Progress, level: Level) => ROOM_ORDER.every((r) => p.cleared[level].includes(r));
export const rewardsOpen = (p: Progress) => p.best > 0 || totalPlaced(p) >= REWARD_AT;
export const shouldCelebrate = (p: Progress) => isHouseDone(p) && !p.celebrated[p.level];

export const levelStars = (p: Progress, level: Level) =>
  ROOM_ORDER.reduce((n, r) => n + (p.stars[level][r] ?? 0), 0);

/** What tidying the remaining rooms will open next, to keep the player going. */
export function nextGoal(p: Progress): string | null {
  const left = unfinishedRooms(p).length;
  if (left === 0) return null;
  const rooms = (n: number) => `${n} more room${n === 1 ? '' : 's'}`;
  if (!rewardsOpen(p)) {
    const need = Math.ceil((REWARD_AT - totalPlaced(p)) / LEVEL_ITEMS[p.level]);
    return `${rooms(need)} to unlock Sweep for Tatsu`;
  }
  if (p.best === 0) return `${rooms(left)} to unlock Dress the bedroom and Koro’s Tidy Run`;
  if (p.level < 3 && p.best < p.level) return `${rooms(left)} to open Level ${p.level + 1}`;
  return `${rooms(left)} to the puppy party`;
}

export function unfinishedRooms(p: Progress, except?: RoomId): RoomId[] {
  return ROOM_ORDER.filter((r) => r !== except && !isRoomDone(p, r));
}

export function nextLevel(p: Progress): Level | null {
  const n = p.level + 1;
  return n <= 3 && isLevelOpen(p, n as Level) ? (n as Level) : null;
}

export function isRewardPlayable(p: Progress, reward: RewardId): boolean {
  if (reward === 'tatsu') return rewardsOpen(p);
  return p.best > 0;
}

export function roomPrompt(p: Progress, room: RoomId): RoomPrompt {
  if (isHouseDone(p)) return { kind: 'houseDone', next: nextLevel(p) };
  if (isRoomDone(p, room)) return { kind: 'roomDone', rooms: unfinishedRooms(p, room), reward: rewardsOpen(p) };
  return { kind: 'none' };
}

export type RunResult = 'running' | 'won' | 'lost';

/** One go at a room: won once every thing is back; when timed, lost if the clock reaches zero first. */
export function runResult(placed: number, total: number, elapsedSec: number, timed = true): RunResult {
  if (placed >= total) return 'won';
  return timed && elapsedSec >= ROOM_SECONDS ? 'lost' : 'running';
}

export function setLevel(p: Progress, level: Level): Progress {
  return isLevelOpen(p, level) ? { ...p, level } : p;
}

const KEY = 'komorebi.progress.v2';

const isLevel = (v: unknown): v is Level => v === 1 || v === 2 || v === 3;

export function parseProgress(raw: string | null): Progress {
  const base = emptyProgress();
  if (!raw) return base;
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof Progress, unknown>>;
    const best = data.best;
    base.best = isLevel(best) ? best : 0;
    const cleared = (data.cleared ?? {}) as Record<string, unknown>;
    const celebrated = (data.celebrated ?? {}) as Record<string, unknown>;
    for (const l of LEVELS) {
      const list = cleared[l];
      if (Array.isArray(list)) base.cleared[l] = ROOM_ORDER.filter((r) => list.includes(r));
      if (isLevelDone(base, l) && base.best < l) base.best = l;
    }
    for (const l of LEVELS) base.celebrated[l] = celebrated[l] === true && isLevelDone(base, l);
    const stars = (data.stars ?? {}) as Record<string, Record<string, unknown> | undefined>;
    for (const l of LEVELS)
      for (const r of base.cleared[l]) {
        const v = stars[l]?.[r];
        base.stars[l][r] = v === 1 || v === 2 || v === 3 ? v : 1;
      }
    if (isLevel(data.level) && isLevelOpen(base, data.level)) base.level = data.level;
    return base;
  } catch {
    return base;
  }
}

export function loadProgress(): Progress {
  try {
    return parseProgress(localStorage.getItem(KEY));
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private mode: progress lives for this visit only */
  }
}
