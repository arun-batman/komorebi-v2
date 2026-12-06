import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ROOMS, ROOM_ORDER, ROOM_SECONDS, describeLimit, formatClock, itemsFor, type Level, type RoomId } from '../game/rooms';
import { REWARD_AT, isRoomDone, nextGoal, roomPrompt, runResult, totalPlaced, unfinishedRooms, type Progress, type Stars } from '../game/progress';
import { PuppyArt } from '../ui/art';
import type { BedroomTheme, DecorPiece } from '../game/decor';
import { RoomStage } from './RoomStage';
import { LightButton } from '../ui/LightButton';
import { Dialogue } from '../ui/Dialogue';
import { nextChat, type SpeakerId } from '../game/talk';
import type { Hero } from '../game/hero';

interface Props {
  room: RoomId;
  progress: Progress;
  theme: BedroomTheme;
  /** The bedroom's decorations (shown in the bedroom only). */
  decor: DecorPiece[];
  lightsOn: boolean;
  /** The player's character, walking about the room. */
  hero: Hero;
  /** Against the clock (age 6 and up), or at the player's own pace. */
  timed: boolean;
  onToggleLights: () => void;
  /** Every thing went back before the clock ran out, in `seconds`. */
  onCleared: (room: RoomId, seconds: number) => void;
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
  const [party, setParty] = useState(false);
  const [chat, setChat] = useState<{ name: string; pages: string[]; key: number } | null>(null);
  const startAt = useRef(0);
  // While someone is talking the room stands still, clock included.
  const pausedAt = useRef<number | null>(null);
  const placedRef = useRef(placed);
  const { onCleared, timed } = p;

  const finish = useCallback(
    (result: 'won' | 'lost', at: number) => {
      setPhase(result);
      setElapsed(timed ? Math.min(at, ROOM_SECONDS) : at);
      if (result === 'won') {
        setFinishTime(at);
        setParty(true);
        // No clock, no race: every tidy room is worth all three stars.
        onCleared(p.room, timed ? at : 0);
      }
    },
    [onCleared, p.room, timed],
  );

  // The clock: a rAF tick while running; the run ends on the last thing put back or at zero.
  useEffect(() => {
    if (phase !== 'running' || chat) return;
    let raf = 0;
    const tick = () => {
      const t = (performance.now() - startAt.current) / 1000;
      const r = runResult(placedRef.current.length, total, t, timed);
      if (r === 'lost') return finish('lost', t);
      setElapsed(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, total, finish, chat, timed]);

  const onTalk = useCallback(
    (who: SpeakerId) => {
      if (chat) return;
      if (phase === 'running') pausedAt.current = performance.now();
      setChat({ ...nextChat(who, timed), key: performance.now() });
    },
    [chat, phase, timed],
  );

  const endTalk = useCallback(() => {
    if (pausedAt.current !== null) {
      startAt.current += performance.now() - pausedAt.current;
      pausedAt.current = null;
    }
    setChat(null);
  }, []);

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
      if (runResult(next.length, total, t, timed) === 'won') finish('won', t);
    },
    [total, finish, timed],
  );

  const left = Math.max(0, ROOM_SECONDS - elapsed);
  const shownSeconds = phase === 'ready' ? ROOM_SECONDS : Math.ceil(left - 1e-6);
  const prompt = roomPrompt(p.progress, p.room);
  // The whole-house dance has its own screen; every other tidy room gets a puppy party here.
  const showParty = party && phase === 'won' && prompt.kind === 'roomDone';
  const hurry = timed && phase === 'running' && left <= 10;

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

      {timed ? (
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
      ) : (
        // No clock for young players: the bar fills as things go back instead.
        <div className={`timer untimed ${phase}`}>
          <span className="timer-secs no-rush">No rush!</span>
          <span className="timer-bar" aria-hidden>
            <i style={{ transform: `scaleX(${placed.length / total})` }} />
          </span>
          <span className={`count ${placed.length >= total ? 'complete' : ''}`} aria-label={`${placed.length} of ${total} put back`}>
            {placed.length}/{total}
          </span>
        </div>
      )}

      <div className="stage-wrap">
        <RoomStage
          room={p.room}
          theme={p.room === 'bedroom' ? p.theme : 'classic'}
          items={items}
          placed={placed}
          lightsOn={p.lightsOn}
          enabled={phase === 'running' && !chat}
          onPlace={onPlace}
          onTalk={phase === 'running' || phase === 'won' ? onTalk : undefined}
          hero={p.hero}
          decor={p.room === 'bedroom' ? p.decor : undefined}
        />

        {chat && <Dialogue key={chat.key} name={chat.name} pages={chat.pages} onClose={endTalk} />}

        {phase === 'ready' && (
          <div className="overlay">
            <div className="overlay-card">
              <p className="overlay-title">
                Put {total} things back
                <br />
                {timed ? <>in {describeLimit()}</> : <>at your own pace</>}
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

      {showParty && (
        <RoomParty
          room={p.room}
          seconds={finishTime ?? 0}
          stars={p.progress.stars[level][p.room] ?? 1}
          progress={p.progress}
          timed={timed}
          onNext={(r) => p.onRoom(r)}
          onRewards={prompt.reward ? p.onRewards : undefined}
          onStay={() => setParty(false)}
        />
      )}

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
              {finishTime !== null && timed ? `Tidy in ${formatClock(finishTime)}!` : `${def.name} is tidy`}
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

/** The puppies dance for every tidy room: stars for speed, how many rooms are left, and what that unlocks. */
function RoomParty({ room, seconds, stars, progress, timed, onNext, onRewards, onStay }: {
  room: RoomId;
  timed: boolean;
  seconds: number;
  stars: Stars;
  progress: Progress;
  onNext: (r: RoomId) => void;
  onRewards?: () => void;
  onStay: () => void;
}) {
  const left = unfinishedRooms(progress);
  // Carry on round the house from here rather than always back to the first room.
  const after = ROOM_ORDER.slice(ROOM_ORDER.indexOf(room) + 1).concat(ROOM_ORDER);
  const next = after.find((r) => left.includes(r));
  const goal = nextGoal(progress);
  // This room is the one that crossed the line for the first reward.
  const total = totalPlaced(progress);
  const unlocked = progress.best === 0 && total >= REWARD_AT && total - itemsFor(room, progress.level).length < REWARD_AT;
  const earned = Math.min(3, stars) as Stars;
  return (
    <div className="party" role="dialog" aria-label={`${ROOMS[room].name} is spotless`}>
      <div className="confetti" aria-hidden>
        {Array.from({ length: 22 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 6) * 0.16}s`, background: ['#ff8ab8', '#ffd35c', '#7fd8ff', '#9be27f'][i % 4] }} />
        ))}
      </div>
      <div className="party-card">
        <div className="dogs party-dogs" aria-hidden>
          <PuppyArt className="dog d1" />
          <PuppyArt className="dog d2" coat="#fdfaf5" cream="#ffffff" ear="#f6c9d3" collar="#4f8ee0" />
          <PuppyArt className="dog d3" coat="#a0673f" cream="#f3dcc0" ear="#7d4b2a" collar="#5cb85c" />
        </div>
        <h2 className="party-title">{ROOMS[room].name} is spotless!</h2>
        <div className="party-stars" aria-label={`${earned} of 3 stars`}>
          {[1, 2, 3].map((n) => (
            <span key={n} className={`star ${n <= earned ? 'on' : ''}`} style={{ animationDelay: `${0.25 + n * 0.18}s` }} aria-hidden>
              ★
            </span>
          ))}
        </div>
        <p className="party-time">
          {timed ? (
            <>
              Tidy in {formatClock(seconds)}
              {earned < 3 && <span className="party-tip"> · faster for more stars</span>}
            </>
          ) : (
            'Wonderful tidying!'
          )}
        </p>
        <ol className="party-rooms" aria-label="Rooms">
          {ROOM_ORDER.map((r) => (
            <li key={r} className={left.includes(r) ? 'todo' : 'done'}>
              <span className="dot" aria-hidden>{left.includes(r) ? '' : '✓'}</span>
              {ROOMS[r].name}
            </li>
          ))}
        </ol>
        {unlocked && <p className="party-unlock">You unlocked Sweep for Tatsu!</p>}
        {goal && <p className="party-goal">{goal}</p>}
        <div className="party-actions">
          {next && (
            <button className="btn big primary" onClick={() => onNext(next)} autoFocus>
              Next: {ROOMS[next].name} <span aria-hidden>→</span>
            </button>
          )}
          {onRewards && (
            <button className="btn secondary" onClick={onRewards}>
              Choose your reward
            </button>
          )}
          <button className="btn ghost party-stay" onClick={onStay}>
            Stay here
          </button>
        </div>
      </div>
    </div>
  );
}
