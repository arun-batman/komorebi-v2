# Komorebi

A small game about tidying a Japanese house. Pick a room, press Start, and put every object back on its red ring within 2 minutes. Level 1 has 5 things a room, Level 2 has 7 and Level 3 has 10; tidy the whole house to open the next level. Every tidy room earns 1–3 stars for speed and a puppy party that shows how many rooms are left and what they unlock. Put 10 back to unlock Sweep for Tatsu; tidy the whole house once to unlock Dress the bedroom and Koro's Tidy Run.

In Dress the bedroom you pick a style (classic, princess or space) and decorate the room by hand: drag that style's decorations from the tray onto the floor, the bed or other furniture, tap one to turn it, and drag it back to the tray to put it away. Decorations stand only where they are fully supported and keep clear of the spots tidy-up things belong in. They are saved per style and appear in the bedroom when you tidy it.

On upright phones each room is seen from its open side, so its long side runs down the screen; wide screens look in from the front.

```bash
npm install
npm run dev
```

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

- `src/game` — room data (4 rooms × 10 items, ordered easiest first), levels, the 2-minute room clock and progress rules (rewards, levels opening). `decor.ts` holds the bedroom decorations and their saved layout.
- `src/three` — the one shared 3D room: furniture, items, camera fit, drag/tap placement, lights.
- `src/screens` — Home, House, Room, Rewards, dogs dance, Dress the bedroom.
- `src/games` — Sweep for Tatsu and Koro's Tidy Run, with their logic tested separately.

In dev builds, `window.__komorebi.fill(n)` puts back n items and `window.__komorebi.reset()` starts over, for quick playtesting.
