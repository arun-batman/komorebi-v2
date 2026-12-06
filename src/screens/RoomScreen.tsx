import { ITEMS_PER_ROOM, ROOMS, type RoomId } from '../game/rooms';
import { roomPrompt, rewardsOpen, type Progress } from '../game/progress';
import type { BedroomTheme } from '../three/furniture';
import { RoomStage } from './RoomStage';
import { LightButton } from '../ui/LightButton';

interface Props {
  room: RoomId;
  progress: Progress;
  theme: BedroomTheme;
  lightsOn: boolean;
  onToggleLights: () => void;
  onPlace: (room: RoomId, id: string) => void;
  onHouse: () => void;
  onRoom: (room: RoomId) => void;
  onRewards: () => void;
  onContinue: () => void;
}

export function RoomScreen(p: Props) {
  const def = ROOMS[p.room];
  const placed = p.progress.placed[p.room];
  const prompt = roomPrompt(p.progress, p.room);
  const done = placed.length;
  const showHeaderReward = prompt.kind === 'none' && rewardsOpen(p.progress);

  return (
    <div className="screen room-screen">
      <header className="bar">
        <button className="btn ghost" onClick={p.onHouse}>
          <span aria-hidden>←</span> House
        </button>
        <h1 className="bar-title">
          {def.name} <span className={`count ${done >= ITEMS_PER_ROOM ? 'complete' : ''}`}>{done}/{ITEMS_PER_ROOM}</span>
        </h1>
        <div className="bar-actions">
          {showHeaderReward && (
            <button className="btn small primary" onClick={p.onRewards}>
              Choose reward
            </button>
          )}
          <LightButton on={p.lightsOn} onToggle={p.onToggleLights} />
        </div>
      </header>

      <RoomStage
        room={p.room}
        theme={p.room === 'bedroom' ? p.theme : 'classic'}
        placed={placed}
        lightsOn={p.lightsOn}
        onPlace={(id) => p.onPlace(p.room, id)}
      />

      {prompt.kind === 'milestone' && (
        <div className="prompt" role="group" aria-label="Next">
          <button className="btn big secondary" onClick={p.onContinue}>
            Continue cleaning
          </button>
          <button className="btn big primary" onClick={p.onRewards}>
            Choose your reward for cleaning
          </button>
        </div>
      )}
      {prompt.kind === 'roomDone' && (
        <div className="prompt" role="group" aria-label="Next">
          {prompt.rooms.map((r) => (
            <button key={r} className="btn big secondary" onClick={() => p.onRoom(r)}>
              Go to {ROOMS[r].name} <span aria-hidden>→</span>
            </button>
          ))}
          {prompt.reward && (
            <button className="btn big primary" onClick={p.onRewards}>
              Choose your reward for cleaning
            </button>
          )}
        </div>
      )}
      {prompt.kind === 'houseDone' && (
        <div className="prompt" role="group" aria-label="Next">
          <button className="btn big primary" onClick={p.onRewards}>
            Choose your reward
          </button>
        </div>
      )}

      <ul className="names" aria-label="Things to put back">
        {def.items.map((it) => {
          const ok = placed.includes(it.id);
          return (
            <li key={it.id} className={ok ? 'placed' : 'unplaced'}>
              {it.name}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
