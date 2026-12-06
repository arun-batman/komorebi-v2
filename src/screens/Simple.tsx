import { useEffect } from 'react';
import { ITEMS_PER_ROOM, ROOM_ORDER, type RoomId } from '../game/rooms';
import { isHouseDone, isRewardPlayable, type Progress, type RewardId } from '../game/progress';
import { DressArt, HouseArt, KoroArt, PuppyArt, TatsuArt, type HouseProgress } from '../ui/art';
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

export function House({ progress, onRoom, onHome, onRewards }: { progress: Progress; onRoom: (r: RoomId) => void; onHome: () => void; onRewards?: () => void }) {
  const rooms = Object.fromEntries(
    ROOM_ORDER.map((r) => [r, { done: progress.placed[r].length, total: ITEMS_PER_ROOM }]),
  ) as Record<RoomId, HouseProgress>;
  return (
    <div className="screen house">
      <header className="bar">
        <button className="btn ghost" onClick={onHome}>
          <span aria-hidden>←</span> Home
        </button>
        <h1 className="bar-title">House</h1>
        <div className="bar-actions">
          {onRewards && (
            <button className="btn small primary" onClick={onRewards}>
              Choose reward
            </button>
          )}
        </div>
      </header>
      <div className="house-wrap">
        <HouseArt className="house-art" rooms={rooms} onRoom={onRoom} />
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
  const full = isHouseDone(progress);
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
        <button className="btn ghost" onClick={onBack}>
          <span aria-hidden>←</span> {backLabel}
        </button>
        <h1 className="bar-title">Choose your reward</h1>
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

export function Dress({ progress, theme, onTheme, lightsOn, onToggleLights, onPlace, onBack }: {
  progress: Progress;
  theme: BedroomTheme;
  onTheme: (t: BedroomTheme) => void;
  lightsOn: boolean;
  onToggleLights: () => void;
  onPlace: (id: string) => void;
  onBack: () => void;
}) {
  return (
    <div className="screen room-screen dress">
      <header className="bar">
        <button className="btn ghost" onClick={onBack}>
          <span aria-hidden>←</span> Rewards
        </button>
        <h1 className="bar-title">Dress the bedroom</h1>
        <div className="bar-actions">
          <LightButton on={lightsOn} onToggle={onToggleLights} />
        </div>
      </header>
      <RoomStage room="bedroom" theme={theme} placed={progress.placed.bedroom} lightsOn={lightsOn} onPlace={onPlace} />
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
