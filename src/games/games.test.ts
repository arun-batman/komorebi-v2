import { describe, expect, it } from 'vitest';
import { rng } from '../game/rooms';
import { sweep, spawnDust, type Dust } from './tatsuLogic';
import { HEARTS, KORO_X, hop, makeEntity, newKoro, step } from './koroLogic';

const dust = (x: number, y: number, hp = 20, sparkle = false): Dust => ({ id: x * 1000 + y, x, y, r: 10, hp, sparkle, seed: 0 });

describe('Sweep for Tatsu', () => {
  it('clears dust the broom brushes and leaves the rest', () => {
    const res = sweep([dust(50, 50, 20), dust(400, 400)], { x: 0, y: 50 }, { x: 120, y: 50 });
    expect(res.cleared.map((d) => d.x)).toEqual([50]);
    expect(res.dust).toHaveLength(1);
    expect(res.points).toBe(1);
  });

  it('wears big dust down over several strokes', () => {
    const first = sweep([dust(50, 50, 100)], { x: 0, y: 50 }, { x: 60, y: 50 });
    expect(first.cleared).toHaveLength(0);
    expect(first.dust[0].hp).toBe(40);
    const second = sweep(first.dust, { x: 60, y: 50 }, { x: 0, y: 50 });
    expect(second.cleared).toHaveLength(1);
  });

  it('scores sparkles higher', () => {
    expect(sweep([dust(10, 10, 5, true)], { x: 0, y: 10 }, { x: 40, y: 10 }).points).toBe(5);
  });

  it('keeps dust out of Tatsu’s corner', () => {
    const spots = spawnDust(200, 800, 600, rng(3));
    expect(spots.every((d) => !(d.x < 170 && d.y > 430))).toBe(true);
  });
});

describe("Koro's Tidy Run", () => {
  it('hops only from the floor', () => {
    const s = newKoro();
    expect(hop(s)).toBe(true);
    expect(hop(s)).toBe(false);
    step(s, 0.1, 600, rng(1));
    expect(s.y).toBeGreaterThan(0);
  });

  it('loses a heart on a plant, then is briefly safe', () => {
    const s = newKoro();
    s.nextSpawn = 99;
    s.entities = [makeEntity('plant', KORO_X), makeEntity('chest', KORO_X + 10)];
    const ev = step(s, 0.001, 600, rng(1));
    expect(ev.hit).toBe(true);
    expect(s.hearts).toBe(HEARTS - 1);
  });

  it('picks up treats and bounces on cushions', () => {
    const s = newKoro();
    s.nextSpawn = 99;
    s.entities = [makeEntity('sock', KORO_X), makeEntity('cushion', KORO_X)];
    const ev = step(s, 0.001, 600, rng(1));
    expect(ev.picked).toEqual(['sock']);
    expect(ev.bounced).toBe(true);
    expect(s.vy).toBeGreaterThan(0);
  });

  it('ends the run when the hearts run out', () => {
    const s = newKoro();
    s.nextSpawn = 99;
    for (let i = 0; i < HEARTS; i++) {
      s.inv = 0;
      s.entities = [makeEntity('puddle', KORO_X)];
      step(s, 0.001, 600, rng(i));
    }
    expect(s.over).toBe(true);
  });
});
