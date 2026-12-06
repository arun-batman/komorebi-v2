import { describe, expect, it } from 'vitest';
import {
  REWARD_AT,
  emptyProgress,
  isHouseDone,
  isRewardPlayable,
  parseProgress,
  placeItem,
  roomPrompt,
  shouldCelebrate,
  totalPlaced,
  type Progress,
} from './progress';
import { ROOMS, ROOM_ORDER, TOTAL_ITEMS, type RoomId } from './rooms';

function fill(p: Progress, room: RoomId, count = 16): Progress {
  return ROOMS[room].items.slice(0, count).reduce((acc, i) => placeItem(acc, room, i.id), p);
}

describe('progress', () => {
  it('counts unique, valid placements only', () => {
    let p = emptyProgress();
    p = placeItem(p, 'bedroom', 'pillow');
    p = placeItem(p, 'bedroom', 'pillow');
    p = placeItem(p, 'bedroom', 'not-an-item');
    p = placeItem(p, 'bedroom', 'fridge-magnet');
    expect(totalPlaced(p)).toBe(1);
  });

  it('shows no prompt before the reward count', () => {
    const p = fill(emptyProgress(), 'bedroom', REWARD_AT - 1);
    expect(roomPrompt(p, 'bedroom')).toEqual({ kind: 'none' });
  });

  it('offers Continue cleaning / Choose your reward at 10 house-wide', () => {
    let p = fill(emptyProgress(), 'bedroom', 6);
    p = fill(p, 'kitchen', 4);
    expect(roomPrompt(p, 'kitchen')).toEqual({ kind: 'milestone' });
    expect(roomPrompt(p, 'bedroom')).toEqual({ kind: 'milestone' });
  });

  it('hides the two-button prompt after Continue cleaning', () => {
    const p = { ...fill(emptyProgress(), 'living', 12), keepCleaning: true };
    expect(roomPrompt(p, 'living')).toEqual({ kind: 'none' });
  });

  it('lists only the other unfinished rooms when a room is tidy', () => {
    let p = fill(emptyProgress(), 'bedroom');
    p = fill(p, 'kitchen');
    expect(roomPrompt(p, 'bedroom')).toEqual({ kind: 'roomDone', rooms: ['living', 'entry'], reward: true });
  });

  it('locks Dress and Koro until the whole house is tidy', () => {
    const p = fill(emptyProgress(), 'bedroom', 10);
    expect(isRewardPlayable(p, 'tatsu')).toBe(true);
    expect(isRewardPlayable(p, 'dress')).toBe(false);
    expect(isRewardPlayable(p, 'koro')).toBe(false);
    expect(isRewardPlayable(emptyProgress(), 'tatsu')).toBe(false);
  });

  it('opens everything and celebrates once when the house is tidy', () => {
    const p = ROOM_ORDER.reduce((acc, r) => fill(acc, r), emptyProgress());
    expect(totalPlaced(p)).toBe(TOTAL_ITEMS);
    expect(isHouseDone(p)).toBe(true);
    expect(roomPrompt(p, 'entry')).toEqual({ kind: 'houseDone' });
    expect(shouldCelebrate(p)).toBe(true);
    expect(shouldCelebrate({ ...p, celebrated: true })).toBe(false);
    for (const r of ['tatsu', 'dress', 'koro'] as const) expect(isRewardPlayable(p, r)).toBe(true);
  });

  it('parses saved progress defensively', () => {
    expect(parseProgress('not json')).toEqual(emptyProgress());
    const p = parseProgress(JSON.stringify({ placed: { bedroom: ['pillow', 'pillow', 'bogus', 3] }, celebrated: true }));
    expect(p.placed.bedroom).toEqual(['pillow']);
    expect(p.celebrated).toBe(false);
  });
});
