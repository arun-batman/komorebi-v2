export interface Dust {
  id: number;
  x: number;
  y: number;
  r: number;
  /** Sweep distance (px) still needed to clear it. */
  hp: number;
  sparkle: boolean;
  seed: number;
}

export interface Pt {
  x: number;
  y: number;
}

export const ROUND_SECONDS = 60;
export const BROOM_RADIUS = 34;

let nextId = 1;

/** Scatters dust over the floor, keeping clear of Tatsu's corner (bottom-left). */
export function spawnDust(count: number, w: number, h: number, rand: () => number, sparkleChance = 0.08): Dust[] {
  const out: Dust[] = [];
  const pad = 30;
  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 20; tries++) {
      x = pad + rand() * (w - pad * 2);
      y = pad + rand() * (h - pad * 2);
      const inTatsuCorner = x < Math.min(170, w * 0.4) && y > h - 170;
      if (!inTatsuCorner) break;
    }
    const sparkle = rand() < sparkleChance;
    const r = sparkle ? 14 : 12 + rand() * 14;
    out.push({ id: nextId++, x, y, r, hp: sparkle ? 30 : r * 4, sparkle, seed: rand() });
  }
  return out;
}

function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export interface SweepResult {
  dust: Dust[];
  cleared: Dust[];
  points: number;
}

/** Sweeping the broom from a to b wears down every dust bunny it brushes. */
export function sweep(dust: Dust[], a: Pt, b: Pt, radius = BROOM_RADIUS): SweepResult {
  const stroke = Math.hypot(b.x - a.x, b.y - a.y);
  if (stroke < 0.5) return { dust, cleared: [], points: 0 };
  const kept: Dust[] = [];
  const cleared: Dust[] = [];
  for (const d of dust) {
    if (distToSegment(d, a, b) <= radius + d.r) {
      const hp = d.hp - stroke;
      if (hp <= 0) cleared.push(d);
      else kept.push({ ...d, hp, r: Math.max(8, d.r * (0.6 + 0.4 * (hp / (d.hp || 1)))) });
    } else kept.push(d);
  }
  const points = cleared.reduce((n, d) => n + (d.sparkle ? 5 : 1), 0);
  return { dust: kept, cleared, points };
}
