/** The player's own character, chosen when the day starts. */
export type Hero = 'boy' | 'girl';

export const HEROES: { id: Hero; label: string }[] = [
  { id: 'boy', label: 'Boy' },
  { id: 'girl', label: 'Girl' },
];

const KEY = 'komorebi.hero.v1';

export const parseHero = (raw: string | null): Hero | null => (raw === 'boy' || raw === 'girl' ? raw : null);

export function loadHero(): Hero | null {
  try {
    return parseHero(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveHero(h: Hero): void {
  try {
    localStorage.setItem(KEY, h);
  } catch {
    /* private mode: the choice lasts for this visit */
  }
}

/** The player's age, chosen with the character: it decides whether rooms are timed. */
export const MIN_AGE = 3;
export const MAX_AGE = 100;
/** Ages 3 to 5 tidy at their own pace; from 6 the clock runs. */
export const TIMED_FROM = 6;

const AGE_KEY = 'komorebi.age.v1';

/** A whole number from 3 to 100, or null for anything else (blank, 2, 101, 4.5, "abc"). */
export function parseAge(raw: string | null | undefined): number | null {
  if (raw == null || !/^\s*\d+\s*$/.test(raw)) return null;
  const n = Number(raw);
  return n >= MIN_AGE && n <= MAX_AGE ? n : null;
}

export const isTimed = (age: number) => age >= TIMED_FROM;

export function loadAge(): number | null {
  try {
    return parseAge(localStorage.getItem(AGE_KEY));
  } catch {
    return null;
  }
}

export function saveAge(age: number): void {
  try {
    localStorage.setItem(AGE_KEY, String(age));
  } catch {
    /* private mode: the choice lasts for this visit */
  }
}
