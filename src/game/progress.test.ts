import { describe, expect, it } from 'vitest';
import {
  REWARD_AT,
  clearRoom,
  emptyProgress,
  hasStarted,
  isHouseDone,
  isLevelOpen,
  isRewardPlayable,
  parseProgress,
  roomPrompt,
  runResult,
  setLevel,
  shouldCelebrate,
  totalPlaced,
  type Progress,
} from './progress';
import { LEVEL_ITEMS, ROOM_ORDER, ROOM_SECONDS, describeLimit, formatClock, itemsFor, type RoomId } from './rooms';

const clearAll = (p: Progress, rooms: RoomId[] = ROOM_ORDER) => rooms.reduce(clearRoom, p);

describe('levels', () => {
  it('uses 5, 7 then 10 things per room, never more than 10', () => {
    expect(LEVEL_ITEMS).toEqual({ 1: 5, 2: 7, 3: 10 });
    for (const r of ROOM_ORDER) {
      expect(itemsFor(r, 1)).toHaveLength(5);
      expect(itemsFor(r, 3)).toHaveLength(10);
      // Each level adds to the one before it.
      expect(itemsFor(r, 2).slice(0, 5)).toEqual(itemsFor(r, 1));
    }
  });

  it('opens each level only after the house is tidied on the one before', () => {
    let p = emptyProgress();
    expect(isLevelOpen(p, 2)).toBe(false);
    expect(setLevel(p, 2).level).toBe(1);
    p = clearAll(p);
    expect(p.best).toBe(1);
    expect(isLevelOpen(p, 2)).toBe(true);
    expect(isLevelOpen(p, 3)).toBe(false);
    p = setLevel(p, 2);
    expect(p.level).toBe(2);
    expect(isHouseDone(p)).toBe(false);
    p = clearAll(p);
    expect(p.best).toBe(2);
    expect(roomPrompt(p, 'entry')).toEqual({ kind: 'houseDone', next: 3 });
  });

  it('keeps each level’s tidy rooms apart', () => {
    let p = clearAll(emptyProgress());
    p = clearRoom(setLevel(p, 2), 'kitchen');
    expect(p.cleared[2]).toEqual(['kitchen']);
    expect(setLevel(p, 1).cleared[1]).toHaveLength(4);
  });
});

describe('timer', () => {
  it('wins when everything is back in time, loses at zero', () => {
    expect(ROOM_SECONDS).toBe(120);
    expect(runResult(3, 5, 40)).toBe('running');
    expect(runResult(5, 5, 119.9)).toBe('won');
    expect(runResult(4, 5, 120)).toBe('lost');
    // Putting the last thing back as the clock hits zero still counts.
    expect(runResult(5, 5, 120)).toBe('won');
  });

  it('shows the clock as m:ss and the limit in words', () => {
    expect(formatClock(120)).toBe('2:00');
    expect(formatClock(65.2)).toBe('1:06');
    expect(formatClock(7)).toBe('0:07');
    expect(formatClock(-1)).toBe('0:00');
    expect(describeLimit(120)).toBe('2 minutes');
    expect(describeLimit(60)).toBe('1 minute');
    expect(describeLimit(45)).toBe('45 seconds');
  });
});

describe('rewards', () => {
  it('lists the other unfinished rooms when one is tidy', () => {
    const p = clearRoom(emptyProgress(), 'bedroom');
    expect(roomPrompt(p, 'bedroom')).toEqual({ kind: 'roomDone', rooms: ['living', 'kitchen', 'entry'], reward: false });
    expect(roomPrompt(p, 'living')).toEqual({ kind: 'none' });
  });

  it('opens Tatsu at 10 things put back; Dress and Koro once the house is tidy', () => {
    let p = clearRoom(emptyProgress(), 'bedroom');
    expect(isRewardPlayable(p, 'tatsu')).toBe(false);
    p = clearRoom(p, 'living');
    expect(totalPlaced(p)).toBe(REWARD_AT);
    expect(isRewardPlayable(p, 'tatsu')).toBe(true);
    expect(isRewardPlayable(p, 'dress')).toBe(false);
    expect(isRewardPlayable(p, 'koro')).toBe(false);
    p = clearAll(p);
    for (const r of ['tatsu', 'dress', 'koro'] as const) expect(isRewardPlayable(p, r)).toBe(true);
    // They stay open on the next level.
    expect(isRewardPlayable(setLevel(p, 2), 'koro')).toBe(true);
  });

  it('celebrates once per level', () => {
    const p = clearAll(emptyProgress());
    expect(shouldCelebrate(p)).toBe(true);
    expect(shouldCelebrate({ ...p, celebrated: { ...p.celebrated, 1: true } })).toBe(false);
  });
});

describe('saved progress', () => {
  it('parses defensively', () => {
    expect(parseProgress('not json')).toEqual(emptyProgress());
    expect(hasStarted(emptyProgress())).toBe(false);
    const p = parseProgress(JSON.stringify({ level: 3, best: 0, cleared: { 1: ['bedroom', 'bogus', 'bedroom'] }, celebrated: { 1: true } }));
    expect(p.cleared[1]).toEqual(['bedroom']);
    expect(p.level).toBe(1);
    expect(p.celebrated[1]).toBe(false);
    expect(hasStarted(p)).toBe(true);
  });

  it('round-trips', () => {
    const p = setLevel(clearAll(emptyProgress()), 2);
    expect(parseProgress(JSON.stringify(p))).toEqual(p);
  });
});
