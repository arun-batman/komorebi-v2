import { useEffect } from 'react';
import { LEVELS, LEVEL_ITEMS, ROOMS, ROOM_ORDER, describeLimit, type Level, type RoomId } from '../game/rooms';
import { isLevelDone, isLevelOpen, isRewardPlayable, isRoomDone, levelStars, nextGoal, type Progress, type RewardId } from '../game/progress';
import { DressArt, HouseArt, KoroArt, PuppyArt, RoomArt, TatsuArt } from '../ui/art';
import type { BedroomTheme } from '../three/furniture';
import { RoomStage } from './RoomStage';
import { LightButton } from '../ui/LightButton';

/* ---------- Home ---------- */

export function Home({ started, onStart, onRestart }: { started: boolean; onStart: () => void; onRestart: () => void }) {
  return (
    <div className="screen home">
      <div className="sunbeams" aria-hidden />
      <h1 className="logo">Komorebi</h1>
      <HouseArt className="home-art" />
      <div className="home-actions">
        {started ? (
          <>
            <button className="btn big primary" onClick={onStart}>
              Continue the day
            </button>
            <button className="btn big secondary" onClick={onRestart}>
              Start the day over
            </button>
          </>
        ) : (
          <button className="btn big primary" onClick={onStart}>
            Step inside
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- House ---------- */

export function House({ progress, onLevel, onRoom, onHome, onRewards }: {
  progress: Progress;
  onLevel: (l: Level) => void;
  onRoom: (r: RoomId) => void;
  onHome: () => void;
  onRewards?: () => void;
}) {
  const level = progress.level;
  return (
    <div className="screen house">
      <header className="bar">
        <button className="btn ghost" onClick={onHome} aria-label="Back to home">
          <span aria-hidden>←</span> <span className="back-label">Home</span>
        </button>
        <h1 className="bar-title">
          <span className="title-text">House</span>
        </h1>
        <div className="bar-actions">
          {onRewards && (
            <button className="btn small primary" onClick={onRewards}>
              Rewards
            </button>
          )}
        </div>
      </header>

      <div className="levels" role="radiogroup" aria-label="Level">
        {LEVELS.map((l) => {
          const open = isLevelOpen(progress, l);
          const done = isLevelDone(progress, l);
          return (
            <button
              key={l}
              role="radio"
              aria-checked={l === level}
              disabled={!open}
              className={`level ${l === level ? 'on' : ''} ${open ? '' : 'locked'}`}
              onClick={() => onLevel(l)}
            >
              <span className="level-name">
                Level {l}
                {done && <span className="tick" aria-label="done"> ✓</span>}
              </span>
              <span className="level-sub">
                {!open ? 'Locked' : levelStars(progress, l) > 0 ? `★ ${levelStars(progress, l)}/12` : `${LEVEL_ITEMS[l]} things a room`}
              </span>
            </button>
          );
        })}
      </div>
      <p className="house-hint">
        Tidy each room in {describeLimit()}.{nextGoal(progress) && ` ${nextGoal(progress)}.`}
      </p>

      <div className="house-grid">
        <div className="roof" aria-hidden />
        {ROOM_ORDER.map((r) => {
          const done = isRoomDone(progress, r);
          const stars = progress.stars[level][r] ?? 0;
          return (
            <button key={r} className={`room-tile ${done ? 'done' : ''}`} onClick={() => onRoom(r)} aria-label={`${ROOMS[r].name}${done ? ', tidy' : ''}`}>
              <RoomArt id={r} className="room-tile-art" />
              <span className="room-tile-label">
                <span className="room-tile-name">{ROOMS[r].name}</span>
                <span className="room-tile-state">
                  {done ? (
                    <span className="tile-stars" aria-label={`Tidy, ${stars} of 3 stars`}>
                      {[1, 2, 3].map((n) => (
                        <span key={n} className={n <= stars ? 'on' : ''}>★</span>
                      ))}
                    </span>
                  ) : (
                    `${LEVEL_ITEMS[level]} things`
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Dogs dancing ---------- */

export function Dance({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, 3600);
    return () => window.clearTimeout(t);
  }, [onDone]);
  return (
    <div className="screen dance" onClick={onDone} role="button" tabIndex={0} aria-label="Continue to rewards" onKeyDown={onDone}>
      <div className="confetti" aria-hidden>
        {Array.from({ length: 28 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 0.18}s`, background: ['#ff8ab8', '#ffd35c', '#7fd8ff', '#9be27f'][i % 4] }} />
        ))}
      </div>
      <h1 className="dance-title">Spotless!</h1>
      <div className="dogs">
        <PuppyArt className="dog d1" />
        <PuppyArt className="dog d2" coat="#fdfaf5" cream="#ffffff" ear="#f6c9d3" collar="#4f8ee0" />
        <PuppyArt className="dog d3" coat="#a0673f" cream="#f3dcc0" ear="#7d4b2a" collar="#5cb85c" />
      </div>
      <div className="dance-floor" aria-hidden />
    </div>
  );
}

/* ---------- Reward choice ---------- */

const REWARDS: { id: RewardId; title: string; verb: string }[] = [
  { id: 'tatsu', title: 'Sweep for Tatsu', verb: 'Play' },
  { id: 'dress', title: 'Dress the bedroom', verb: 'Decorate' },
  { id: 'koro', title: "Koro's Tidy Run", verb: 'Play' },
];

function RewardArt({ id }: { id: RewardId }) {
  if (id === 'tatsu') return <TatsuArt className="reward-art" />;
  if (id === 'dress') return <DressArt className="reward-art" />;
  return <KoroArt className="reward-art" />;
}

export function Rewards({ progress, onPick, onBack, backLabel }: { progress: Progress; onPick: (r: RewardId) => void; onBack: () => void; backLabel: string }) {
  const full = progress.best > 0;
  const card = (r: (typeof REWARDS)[number]) => {
    const open = isRewardPlayable(progress, r.id);
    return (
      <button
        key={r.id}
        className={`reward-card ${open ? 'open' : 'locked'}`}
        onClick={open ? () => onPick(r.id) : undefined}
        disabled={!open}
        aria-disabled={!open}
      >
        <RewardArt id={r.id} />
        <span className="reward-title">{r.title}</span>
        <span className="reward-cta">{open ? r.verb : 'Locked'}</span>
      </button>
    );
  };
  return (
    <div className="screen rewards">
      <header className="bar">
        <button className="btn ghost" onClick={onBack} aria-label={backLabel}>
          <span aria-hidden>←</span> <span className="back-label">{backLabel}</span>
        </button>
        <h1 className="bar-title">
          <span className="title-text">Choose your reward</span>
        </h1>
        <div className="bar-actions" />
      </header>
      {full ? (
        <div className="reward-grid three">{REWARDS.map(card)}</div>
      ) : (
        <div className="reward-layout">
          <div className="reward-grid one">{card(REWARDS[0])}</div>
          <div className="locked-group">
            <p className="lock-line">Available when the entire house is cleaned up.</p>
            <div className="reward-grid two">{REWARDS.slice(1).map(card)}</div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Dress the bedroom ---------- */

const THEMES: { id: BedroomTheme; label: string }[] = [
  { id: 'princess', label: 'Princess' },
  { id: 'space', label: 'Space' },
  { id: 'classic', label: 'Classic' },
];

const TIDY_BEDROOM = ROOMS.bedroom.items.map((i) => i.id);

export function Dress({ theme, onTheme, lightsOn, onToggleLights, onBack }: {
  theme: BedroomTheme;
  onTheme: (t: BedroomTheme) => void;
  lightsOn: boolean;
  onToggleLights: () => void;
  onBack: () => void;
}) {
  return (
    <div className="screen room-screen dress">
      <header className="bar">
        <button className="btn ghost" onClick={onBack} aria-label="Back to rewards">
          <span aria-hidden>←</span> <span className="back-label">Rewards</span>
        </button>
        <h1 className="bar-title">
          <span className="title-text">Dress the bedroom</span>
        </h1>
        <div className="bar-actions">
          <LightButton on={lightsOn} onToggle={onToggleLights} />
        </div>
      </header>
      <RoomStage room="bedroom" theme={theme} placed={TIDY_BEDROOM} lightsOn={lightsOn} enabled={false} onPlace={() => {}} />
      <div className="prompt themes" role="radiogroup" aria-label="Bedroom style">
        {THEMES.map((t) => (
          <button key={t.id} role="radio" aria-checked={theme === t.id} className={`btn big ${theme === t.id ? 'primary' : 'secondary'}`} onClick={() => onTheme(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
