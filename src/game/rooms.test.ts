import { describe, expect, it } from 'vitest';
import { HALF_D, HALF_W, ITEMS_PER_ROOM, ROOMS, ROOM_H, ROOM_ORDER, messLayout } from './rooms';

describe('rooms', () => {
  it.each(ROOM_ORDER)('%s has sixteen unique items with slots inside the room', (id) => {
    const room = ROOMS[id];
    expect(room.items).toHaveLength(ITEMS_PER_ROOM);
    expect(new Set(room.items.map((i) => i.id)).size).toBe(ITEMS_PER_ROOM);
    for (const item of room.items) {
      const [x, y, z] = item.slot;
      expect(Math.abs(x)).toBeLessThan(HALF_W);
      expect(Math.abs(z)).toBeLessThan(HALF_D);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(ROOM_H);
    }
  });

  it.each(ROOM_ORDER)('%s slots are far enough apart to drop on honestly', (id) => {
    const slots = ROOMS[id].items.map((i) => i.slot);
    for (let a = 0; a < slots.length; a++) {
      for (let b = a + 1; b < slots.length; b++) {
        const d = Math.hypot(slots[a][0] - slots[b][0], slots[a][1] - slots[b][1], slots[a][2] - slots[b][2]);
        expect(d, `${ROOMS[id].items[a].id} vs ${ROOMS[id].items[b].id}`).toBeGreaterThan(0.45);
      }
    }
  });

  it.each(ROOM_ORDER)('%s mess stays in its free floor zone without piling up', (id) => {
    const room = ROOMS[id];
    const spots = messLayout(room);
    const [x0, z0, x1, z1] = room.messZone;
    for (const s of spots) {
      expect(s.x).toBeGreaterThanOrEqual(x0);
      expect(s.x).toBeLessThanOrEqual(x1);
      expect(s.z).toBeGreaterThanOrEqual(z0);
      expect(s.z).toBeLessThanOrEqual(z1);
    }
    for (let a = 0; a < spots.length; a++) {
      for (let b = a + 1; b < spots.length; b++) {
        expect(Math.hypot(spots[a].x - spots[b].x, spots[a].z - spots[b].z)).toBeGreaterThan(0.45);
      }
    }
    expect(messLayout(room)).toEqual(spots);
  });
});
