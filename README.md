# Komorebi

A small game about tidying a Japanese house. Walk the house, pick objects up in the 3D room and drop them on their red rings. Put 10 back to unlock Sweep for Tatsu; tidy the whole house to unlock Dress the bedroom and Koro's Tidy Run.

```bash
npm install
npm run dev
```

Checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

- `src/game` — room data (4 rooms × 16 items) and progress rules (rewards at 10, room/house done).
- `src/three` — the one shared 3D room: furniture, items, camera fit, drag/tap placement, lights.
- `src/screens` — Home, House, Room, Rewards, dogs dance, Dress the bedroom.
- `src/games` — Sweep for Tatsu and Koro's Tidy Run, with their logic tested separately.

In dev builds, `window.__komorebi.fill(n)` puts back n items and `window.__komorebi.reset()` starts over, for quick playtesting.
