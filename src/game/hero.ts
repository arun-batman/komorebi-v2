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
