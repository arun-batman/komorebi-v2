export type EntityKind = 'sock' | 'ball' | 'book' | 'cushion' | 'plant' | 'chest' | 'puddle';

export interface Entity {
  id: number;
  kind: EntityKind;
  x: number;
  /** Bottom of the entity, measured up from the floor. */
  lift: number;
  w: number;
  h: number;
  done: boolean;
}

export interface KoroState {
  time: number;
  speed: number;
  scroll: number;
  y: number;
  vy: number;
  onGround: boolean;
  inv: number;
  hearts: number;
  score: number;
  picked: number;
  entities: Entity[];
  nextSpawn: number;
  over: boolean;
  bounce: number;
}

export const KORO_X = 90;
export const KORO_W = 62;
export const KORO_H = 50;
export const GRAVITY = 2300;
export const HOP_V = 860;
export const CUSHION_V = 1080;
export const START_SPEED = 300;
export const MAX_SPEED = 560;
export const HEARTS = 3;

export const COLLECTIBLE: Record<EntityKind, boolean> = {
  sock: true, ball: true, book: true, cushion: false, plant: false, chest: false, puddle: false,
};
export const HAZARD: Record<EntityKind, boolean> = {
  sock: false, ball: false, book: false, cushion: false, plant: true, chest: true, puddle: true,
};

const SIZES: Record<EntityKind, [number, number]> = {
  sock: [30, 30], ball: [28, 28], book: [34, 28], cushion: [84, 20], plant: [42, 62], chest: [72, 50], puddle: [80, 10],
};

export function newKoro(): KoroState {
  return {
    time: 0, speed: START_SPEED, scroll: 0, y: 0, vy: 0, onGround: true, inv: 0, hearts: HEARTS,
    score: 0, picked: 0, entities: [], nextSpawn: 1.2, over: false, bounce: 0,
  };
}

let eid = 1;
export function makeEntity(kind: EntityKind, x: number, lift = 0): Entity {
  const [w, h] = SIZES[kind];
  return { id: eid++, kind, x, lift, w, h, done: false };
}

/** One beat of the hallway: an obstacle, a cushion to bounce on, or treats to pick up. */
export function spawnPattern(x: number, rand: () => number): Entity[] {
  const r = rand();
  const treat = (): EntityKind => (['sock', 'ball', 'book'] as const)[Math.floor(rand() * 3)];
  if (r < 0.22) return [makeEntity('plant', x), makeEntity(treat(), x + 6, 120)];
  if (r < 0.4) return [makeEntity('chest', x), makeEntity(treat(), x + 18, 130)];
  if (r < 0.56) return [makeEntity('puddle', x), makeEntity(treat(), x + 160, 0)];
  if (r < 0.74) return [makeEntity('cushion', x), makeEntity(treat(), x + 80, 220), makeEntity(treat(), x + 140, 200)];
  return [makeEntity(treat(), x, 0), makeEntity(treat(), x + 60, 0), makeEntity(treat(), x + 120, 60)];
}

function overlaps(s: KoroState, e: Entity): boolean {
  const kx0 = KORO_X - KORO_W / 2 + 8;
  const kx1 = KORO_X + KORO_W / 2 - 8;
  const ky0 = s.y;
  const ky1 = s.y + KORO_H - 6;
  const ex0 = e.x - e.w / 2;
  const ex1 = e.x + e.w / 2;
  const ey0 = e.lift;
  const ey1 = e.lift + e.h;
  return kx1 > ex0 && kx0 < ex1 && ky1 > ey0 && ky0 < ey1;
}

export function hop(s: KoroState): boolean {
  if (s.over || !s.onGround) return false;
  s.vy = HOP_V;
  s.onGround = false;
  return true;
}

export interface StepEvents {
  picked: EntityKind[];
  hit: boolean;
  bounced: boolean;
}

/** Advance the run by dt seconds. Mutates and returns the state's events. `viewW` is the visible hallway width. */
export function step(s: KoroState, dt: number, viewW: number, rand: () => number): StepEvents {
  const ev: StepEvents = { picked: [], hit: false, bounced: false };
  if (s.over) return ev;
  s.time += dt;
  s.speed = Math.min(MAX_SPEED, START_SPEED + s.time * 6);
  const dx = s.speed * dt;
  s.scroll += dx;
  s.score += dx / 40;
  s.inv = Math.max(0, s.inv - dt);
  s.bounce = Math.max(0, s.bounce - dt);

  // Vertical motion (y is height above the floor).
  if (!s.onGround) {
    s.vy -= GRAVITY * dt;
    s.y += s.vy * dt;
    if (s.y <= 0) {
      s.y = 0;
      s.vy = 0;
      s.onGround = true;
    }
  }

  for (const e of s.entities) e.x -= dx;
  s.entities = s.entities.filter((e) => e.x + e.w > -40 && !e.done);

  s.nextSpawn -= dt;
  if (s.nextSpawn <= 0) {
    s.entities.push(...spawnPattern(viewW + 80, rand));
    s.nextSpawn = 1.0 + rand() * 0.8 - Math.min(0.35, s.time / 200);
  }

  for (const e of s.entities) {
    if (e.done || !overlaps(s, e)) continue;
    if (COLLECTIBLE[e.kind]) {
      e.done = true;
      s.picked += 1;
      s.score += 10;
      ev.picked.push(e.kind);
    } else if (e.kind === 'cushion') {
      if (s.vy <= 0) {
        s.vy = CUSHION_V;
        s.onGround = false;
        s.y = Math.max(s.y, e.lift + e.h);
        s.score += 5;
        s.bounce = 0.4;
        ev.bounced = true;
      }
    } else if (HAZARD[e.kind] && s.inv <= 0) {
      s.hearts -= 1;
      s.inv = 1.3;
      ev.hit = true;
      if (s.hearts <= 0) s.over = true;
    }
  }
  return ev;
}
