import { ITEMS_PER_ROOM, ROOMS, ROOM_ORDER, TOTAL_ITEMS, type RoomId } from './rooms';

/** House-wide number of items put back that opens the first reward. */
export const REWARD_AT = 10;

export interface Progress {
  placed: Record<RoomId, string[]>;
  /** The dogs have danced for this finished house. */
  celebrated: boolean;
  /** The player chose "Continue cleaning" after the first reward opened. */
  keepCleaning: boolean;
}

export type RewardId = 'tatsu' | 'dress' | 'koro';

export type RoomPrompt =
  | { kind: 'none' }
  /** 10+ items put back, this room still has work: Continue cleaning / Choose your reward. */
  | { kind: 'milestone' }
  /** This room is tidy, others still have work: one button per unfinished room. */
  | { kind: 'roomDone'; rooms: RoomId[]; reward: boolean }
  /** Whole house is tidy. */
  | { kind: 'houseDone' };

export function emptyProgress(): Progress {
  return {
    placed: { bedroom: [], living: [], kitchen: [], entry: [] },
    celebrated: false,
    keepCleaning: false,
  };
}

export function placeItem(p: Progress, room: RoomId, itemId: string): Progress {
  if (!ROOMS[room].items.some((i) => i.id === itemId)) return p;
  if (p.placed[room].includes(itemId)) return p;
  return { ...p, placed: { ...p.placed, [room]: [...p.placed[room], itemId] } };
}

export const roomPlaced = (p: Progress, room: RoomId) => p.placed[room].length;
export const totalPlaced = (p: Progress) => ROOM_ORDER.reduce((n, r) => n + p.placed[r].length, 0);
export const isRoomDone = (p: Progress, room: RoomId) => roomPlaced(p, room) >= ITEMS_PER_ROOM;
export const isHouseDone = (p: Progress) => totalPlaced(p) >= TOTAL_ITEMS;
export const hasStarted = (p: Progress) => totalPlaced(p) > 0;
export const rewardsOpen = (p: Progress) => totalPlaced(p) >= REWARD_AT;
export const shouldCelebrate = (p: Progress) => isHouseDone(p) && !p.celebrated;

export function unfinishedRooms(p: Progress, except?: RoomId): RoomId[] {
  return ROOM_ORDER.filter((r) => r !== except && !isRoomDone(p, r));
}

export function isRewardPlayable(p: Progress, reward: RewardId): boolean {
  if (reward === 'tatsu') return rewardsOpen(p) || isHouseDone(p);
  return isHouseDone(p);
}

export function roomPrompt(p: Progress, room: RoomId): RoomPrompt {
  if (isHouseDone(p)) return { kind: 'houseDone' };
  if (isRoomDone(p, room)) {
    return { kind: 'roomDone', rooms: unfinishedRooms(p, room), reward: rewardsOpen(p) };
  }
  if (rewardsOpen(p) && !p.keepCleaning) return { kind: 'milestone' };
  return { kind: 'none' };
}

const KEY = 'komorebi.progress.v1';

export function parseProgress(raw: string | null): Progress {
  const base = emptyProgress();
  if (!raw) return base;
  try {
    const data = JSON.parse(raw) as Partial<Progress>;
    for (const r of ROOM_ORDER) {
      const ids = data.placed?.[r];
      if (!Array.isArray(ids)) continue;
      const valid = new Set(ROOMS[r].items.map((i) => i.id));
      base.placed[r] = [...new Set(ids.filter((id): id is string => typeof id === 'string' && valid.has(id)))];
    }
    base.celebrated = data.celebrated === true && isHouseDone(base);
    base.keepCleaning = data.keepCleaning === true;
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
