import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ROOMS, ROOM_SECONDS, describeLimit, formatClock, itemsFor, type Level, type RoomId } from '../game/rooms';
import { isRoomDone, roomPrompt, runResult, type Progress } from '../game/progress';
import type { BedroomTheme } from '../three/furniture';
import { RoomStage } from './RoomStage';
import { LightButton } from '../ui/LightButton';

interface Props {
  room: RoomId;
  progress: Progress;
  theme: BedroomTheme;
  lightsOn: boolean;
  onToggleLights: () => void;
  /** Every thing went back before the clock ran out. */
  onCleared: (room: RoomId) => void;
  onHouse: () => void;
  onRoom: (room: RoomId) => void;
  onRewards: () => void;
  onLevel: (level: Level) => void;
}

type Phase = 'ready' | 'running' | 'won' | 'lost';

/** Keep RoomScreen keyed by room + level so each visit starts with a fresh clock. */
export function RoomScreen(p: Props) {
  const def = ROOMS[p.room];
  const level = p.progress.level;
  const items = useMemo(() => itemsFor(p.room, level), [p.room, level]);
  const total = items.length;
  const alreadyDone = isRoomDone(p.progress, p.room);

  const [phase, setPhase] = useState<Phase>(alreadyDone ? 'won' : 'ready');
  const [placed, setPlaced] = useState<string[]>(() => (alreadyDone ? items.map((i) => i.id) : []));
  const [elapsed, setElapsed] = useState(0);
  const [finishTime, setFinishTime] = useState<number | null>(null);
  const startAt = useRef(0);
  const placedRef = useRef(placed);
  const { onCleared } = p;

  const finish = useCallback(
    (result: 'won' | 'lost', at: number) => {
      setPhase(result);
      setElapsed(Math.min(at, ROOM_SECONDS));
      if (result === 'won') {
        setFinishTime(at);
        onCleared(p.room);
      }
    },
    [onCleared, p.room],
  );

  // The clock: a rAF tick while running; the run ends on the last thing put back or at zero.
  useEffect(() => {
    if (phase !== 'running') return;
    let raf = 0;
    const tick = () => {
      const t = (performance.now() - startAt.current) / 1000;
      const r = runResult(placedRef.current.length, total, t);
      if (r === 'lost') return finish('lost', t);
      setElapsed(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, total, finish]);

  const start = () => {
    placedRef.current = [];
    setPlaced([]);
    setElapsed(0);
    setFinishTime(null);
    startAt.current = performance.now();
    setPhase('running');
  };

  const onPlace = useCallback(
    (id: string) => {
      if (placedRef.current.includes(id)) return;
      const next = [...placedRef.current, id];
      placedRef.current = next;
      setPlaced(next);
      const t = (performance.now() - startAt.current) / 1000;
      if (runResult(next.length, total, t) === 'won') finish('won', t);
    },
    [total, finish],
  );

  const left = Math.max(0, ROOM_SECONDS - elapsed);
  const shownSeconds = phase === 'ready' ? ROOM_SECONDS : Math.ceil(left - 1e-6);
  const prompt = roomPrompt(p.progress, p.room);
  const hurry = phase === 'running' && left <= 10;

  return (
    <div className="screen room-screen">
      <header className="bar">
        <button className="btn ghost" onClick={p.onHouse} aria-label="Back to the house">
          <span aria-hidden>←</span> <span className="back-label">House</span>
        </button>
        <h1 className="bar-title">
          <span className="title-text">{def.name}</span>
          <span className="level-chip">Level {level}</span>
        </h1>
        <div className="bar-actions">
          <LightButton on={p.lightsOn} onToggle={p.onToggleLights} />
        </div>
      </header>

      <div className={`timer ${hurry ? 'hurry' : ''} ${phase}`} role="timer" aria-label={`${shownSeconds} seconds left`}>
        <span className="timer-secs" aria-hidden>
          {formatClock(shownSeconds)}
        </span>
        <span className="timer-bar" aria-hidden>
          <i style={{ transform: `scaleX(${left / ROOM_SECONDS})` }} />
        </span>
        <span className={`count ${placed.length >= total ? 'complete' : ''}`}>
          {placed.length}/{total}
        </span>
      </div>

      <div className="stage-wrap">
        <RoomStage
          room={p.room}
          theme={p.room === 'bedroom' ? p.theme : 'classic'}
          items={items}
          placed={placed}
          lightsOn={p.lightsOn}
          enabled={phase === 'running'}
          onPlace={onPlace}
        />

        {phase === 'ready' && (
          <div className="overlay">
            <div className="overlay-card">
              <p className="overlay-title">
                Put {total} things back
                <br />
                in {describeLimit()}
              </p>
              <button className="btn big primary" onClick={start} autoFocus>
                Start
              </button>
            </div>
          </div>
        )}

        {phase === 'lost' && (
          <div className="overlay">
            <div className="overlay-card">
              <p className="overlay-title">Time’s up!</p>
              <p className="overlay-sub">
                {placed.length} of {total} put back
              </p>
              <button className="btn big primary" onClick={start} autoFocus>
                Try again
              </button>
              <button className="btn secondary" onClick={p.onHouse}>
                House
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="below">
        <ul className="names" aria-label="Things to put back">
          {items.map((it) => (
            <li key={it.id} className={placed.includes(it.id) ? 'placed' : 'unplaced'}>
              {it.name}
            </li>
          ))}
        </ul>
        {phase === 'won' && prompt.kind !== 'none' && (
          <div className="sheet" role="group" aria-label="Next">
            <p className="sheet-title">
              {finishTime !== null ? `Tidy in ${formatClock(finishTime)}!` : `${def.name} is tidy`}
            </p>
            {prompt.kind === 'roomDone' && (
              <>
                <div className="sheet-rooms">
                  {prompt.rooms.map((r) => (
                    <button key={r} className="btn secondary" onClick={() => p.onRoom(r)}>
                      {ROOMS[r].name} <span aria-hidden>→</span>
                    </button>
                  ))}
                </div>
                {prompt.reward && (
                  <button className="btn primary" onClick={p.onRewards}>
                    Choose your reward for cleaning
                  </button>
                )}
              </>
            )}
            {prompt.kind === 'houseDone' && (
              <div className="sheet-rooms">
                <button className="btn primary" onClick={p.onRewards}>
                  Choose your reward
                </button>
                {prompt.next && (
                  <button className="btn secondary" onClick={() => p.onLevel(prompt.next!)}>
                    Level {prompt.next} <span aria-hidden>→</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
