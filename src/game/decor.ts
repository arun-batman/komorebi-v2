import { HALF_D, HALF_W, ROOMS } from './rooms';
import { SEASONS, currentSeason, isSeasonId, type SeasonId } from './seasons';

/** The bedroom's style, chosen in Dress the bedroom: one of the year-round ones, or a season's. */
export type BedroomTheme = 'classic' | 'princess' | 'space' | SeasonId;

/** The year-round styles. */
export const BEDROOM_THEMES: { id: BedroomTheme; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'princess', label: 'Princess' },
  { id: 'space', label: 'Space' },
];

export interface ThemeChoice {
  id: BedroomTheme;
  label: string;
  /** For the seasonal style: which season it is right now, e.g. "Christmas". */
  season?: string;
}

/** The styles to offer on `date`: the year-round ones, plus "Seasonal" while a season is on. */
export function themeChoices(date: Date = new Date()): ThemeChoice[] {
  const s = currentSeason(date);
  return s ? [...BEDROOM_THEMES, { id: s.id, label: 'Seasonal', season: s.name }] : BEDROOM_THEMES;
}

/** A style that can be used on `date`: a season's style only while that season is on. */
export function themeAvailable(t: unknown, date: Date = new Date()): t is BedroomTheme {
  return BEDROOM_THEMES.some((b) => b.id === t) || (isSeasonId(t) && currentSeason(date)?.id === t);
}

/** The name for a style's tray, e.g. "Space things" or "Christmas things". */
export const themeName = (t: BedroomTheme) =>
  BEDROOM_THEMES.find((b) => b.id === t)?.label ?? SEASONS.find((s) => s.id === t)?.name ?? t;

export type DecorKind =
  | 'lantern' | 'bonsai' | 'daruma' | 'bookstack' | 'luckycat' | 'kokeshi'
  | 'castle' | 'crown' | 'unicorn' | 'heartlamp' | 'mirror' | 'rosevase'
  | 'rocket' | 'saturn' | 'astronaut' | 'telescope' | 'moonlamp' | 'ufo'
  | 'xmastree' | 'snowman' | 'presents' | 'reindeer' | 'gingerbread' | 'candycane';

export interface DecorDef {
  kind: DecorKind;
  name: string;
}

/** What each style's tray offers, in tray order. */
export const THEME_DECOR: Record<BedroomTheme, DecorDef[]> = {
  classic: [
    { kind: 'lantern', name: 'Paper lantern' },
    { kind: 'bonsai', name: 'Bonsai tree' },
    { kind: 'daruma', name: 'Daruma doll' },
    { kind: 'bookstack', name: 'Pile of books' },
    { kind: 'luckycat', name: 'Lucky cat' },
    { kind: 'kokeshi', name: 'Kokeshi doll' },
  ],
  princess: [
    { kind: 'castle', name: 'Toy castle' },
    { kind: 'crown', name: 'Crown' },
    { kind: 'unicorn', name: 'Unicorn' },
    { kind: 'heartlamp', name: 'Heart lamp' },
    { kind: 'mirror', name: 'Magic mirror' },
    { kind: 'rosevase', name: 'Roses' },
  ],
  space: [
    { kind: 'rocket', name: 'Rocket' },
    { kind: 'saturn', name: 'Planet lamp' },
    { kind: 'astronaut', name: 'Astronaut' },
    { kind: 'telescope', name: 'Telescope' },
    { kind: 'moonlamp', name: 'Moon lamp' },
    { kind: 'ufo', name: 'Flying saucer' },
  ],
  ...(Object.fromEntries(SEASONS.map((s) => [s.id, s.decor])) as Record<SeasonId, DecorDef[]>),
};

export const decorName = (kind: DecorKind) =>
  Object.values(THEME_DECOR).flat().find((d) => d.kind === kind)?.name ?? kind;

/** One decoration standing in the bedroom: floor position (metres) and turn. */
export interface DecorPiece {
  id: string;
  kind: DecorKind;
  x: number;
  z: number;
  yaw: number;
}

export type DecorByTheme = Record<BedroomTheme, DecorPiece[]>;

/** At most this many decorations per style, so the room stays playable. */
export const MAX_DECOR = 12;
/** How close a decoration may come to a spot where a tidy-up thing belongs. */
export const SLOT_CLEARANCE = 0.3;

/** Spots the tidy-up game needs free: every bedroom thing's home, except wall hooks. */
export const BEDROOM_SLOTS: { x: number; z: number; name: string }[] = ROOMS.bedroom.items
  .filter((i) => i.orient !== 'wall')
  .map((i) => ({ x: i.slot[0], z: i.slot[2], name: i.name.toLowerCase() }));

export const emptyDecor = (): DecorByTheme =>
  Object.fromEntries(Object.keys(THEME_DECOR).map((t) => [t, []])) as unknown as DecorByTheme;

// Any season's pieces are kept, even out of season, so they come back next year.
const isTheme = (v: unknown): v is BedroomTheme => typeof v === 'string' && Object.hasOwn(THEME_DECOR, v);

/** Keeps only well-formed pieces of the right style, inside the room, up to MAX_DECOR. */
export function parseDecor(raw: string | null): DecorByTheme {
  const out = emptyDecor();
  if (!raw) return out;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    for (const [theme, list] of Object.entries(data ?? {})) {
      if (!isTheme(theme) || !Array.isArray(list)) continue;
      const kinds = new Set(THEME_DECOR[theme].map((d) => d.kind));
      const seen = new Set<string>();
      for (const p of list as Partial<DecorPiece>[]) {
        if (out[theme].length >= MAX_DECOR) break;
        if (!p || typeof p.id !== 'string' || seen.has(p.id) || !kinds.has(p.kind as DecorKind)) continue;
        const { x, z, yaw } = p;
        if (![x, z, yaw].every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
        if (Math.abs(x!) >= HALF_W || Math.abs(z!) >= HALF_D) continue;
        seen.add(p.id);
        out[theme].push({ id: p.id, kind: p.kind as DecorKind, x: x!, z: z!, yaw: yaw! });
      }
    }
  } catch {
    /* broken save: start with an empty room */
  }
  return out;
}

const KEY = 'komorebi.decor.v1';

export function loadDecor(): DecorByTheme {
  try {
    return parseDecor(localStorage.getItem(KEY));
  } catch {
    return emptyDecor();
  }
}

export function saveDecor(d: DecorByTheme): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* private mode: decorations last for this visit */
  }
}

/** Same pieces in the same places (used to skip redundant scene updates). */
export function sameDecor(a: readonly DecorPiece[], b: readonly DecorPiece[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((p, i) => {
    const q = b[i];
    return p.id === q.id && p.kind === q.kind && Math.abs(p.x - q.x) < 1e-4 && Math.abs(p.z - q.z) < 1e-4 && Math.abs(p.yaw - q.yaw) < 1e-4;
  });
}

/**
 * Walks outward from (x, z) in rings until `ok` accepts a spot; null if nothing within `reach`.
 * Used to settle a dropped decoration and to keep tidy-up things off decorations.
 */
export function findSpot(
  x: number,
  z: number,
  ok: (x: number, z: number) => boolean,
  reach = 1.2,
  step = 0.08,
): [number, number] | null {
  if (ok(x, z)) return [x, z];
  for (let r = step; r <= reach + 1e-9; r += step) {
    const n = Math.max(8, Math.round((Math.PI * 2 * r) / step));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (ok(px, pz)) return [px, pz];
    }
  }
  return null;
}
