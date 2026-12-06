# Komorebi

A small game about tidying a Japanese house. Pick a room, press Start, and put every object back on its red ring within 2 minutes. Level 1 has 5 things a room, Level 2 has 7 and Level 3 has 10; tidy the whole house to open the next level. Every tidy room earns 1–3 stars for speed and a puppy party that shows how many rooms are left and what they unlock. Put 10 back to unlock Sweep for Tatsu; tidy the whole house once to unlock Dress the bedroom and Koro's Tidy Run.

On upright phones each room is seen from its open side, so its long side runs down the screen; wide screens look in from the front.

```bash
npm install
npm run dev
```

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

- `src/game` — room data (4 rooms × 10 items, ordered easiest first), levels, the 2-minute room clock and progress rules (rewards, levels opening).
- `src/three` — the one shared 3D room: furniture, items, camera fit, drag/tap placement, lights.
- `src/screens` — Home, House, Room, Rewards, dogs dance, Dress the bedroom.
- `src/games` — Sweep for Tatsu and Koro's Tidy Run, with their logic tested separately.

In dev builds, `window.__komorebi.fill(n)` puts back n items and `window.__komorebi.reset()` starts over, for quick playtesting.
