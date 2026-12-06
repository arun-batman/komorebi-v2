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
  };
}

/** Marks a room tidy on the current level. Finishing the last room raises `best`. */
export function clearRoom(p: Progress, room: RoomId): Progress {
  const done = p.cleared[p.level];
  if (done.includes(room)) return p;
  const next: Progress = { ...p, cleared: { ...p.cleared, [p.level]: [...done, room] } };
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

/** One timed go at a room: won once every thing is back, lost when the clock reaches zero first. */
export function runResult(placed: number, total: number, elapsedSec: number): RunResult {
  if (placed >= total) return 'won';
  return elapsedSec >= ROOM_SECONDS ? 'lost' : 'running';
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
