import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ROOMS } from '../game/rooms';
import { MAX_DECOR, THEME_DECOR, themeChoices, themeName, type BedroomTheme, type DecorKind, type DecorPiece } from '../game/decor';
import type { RoomScene } from '../three/RoomScene';
import { decorThumbs } from '../three/thumbs';
import { RoomStage } from './RoomStage';
import { LightButton } from '../ui/LightButton';

const TIDY_BEDROOM = ROOMS.bedroom.items.map((i) => i.id);

/**
 * Dress the bedroom: pick a style, then drag that style's decorations into the room and arrange
 * them. Tap a piece to turn it; drag it back to the tray to put it away. Saved per style.
 */
export function Dress({ theme, onTheme, decor, onDecor, lightsOn, onToggleLights, onBack }: {
  theme: BedroomTheme;
  onTheme: (t: BedroomTheme) => void;
  decor: DecorPiece[];
  onDecor: (pieces: DecorPiece[]) => void;
  lightsOn: boolean;
  onToggleLights: () => void;
  onBack: () => void;
}) {
  const api = useRef<RoomScene | null>(null);
  const tray = THEME_DECOR[theme];
  const pics = useMemo(() => decorThumbs(tray.map((d) => d.kind)), [tray]);
  const [note, setNote] = useState<string | null>(null);
  const full = decor.length >= MAX_DECOR;
  const choices = useMemo(() => themeChoices(), []);

  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 2600);
    return () => window.clearTimeout(t);
  }, [note]);

  const grab = (kind: DecorKind, e: ReactPointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    if (full) return setNote('The room is full. Drag one back here to make space.');
    api.current?.grabNewDecor(kind, e.nativeEvent);
  };

  const counts = new Map<DecorKind, number>();
  for (const p of decor) counts.set(p.kind, (counts.get(p.kind) ?? 0) + 1);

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

      <div className="dress-styles" role="radiogroup" aria-label="Bedroom style">
        {choices.map((t) => (
          <button
            key={t.id}
            role="radio"
            aria-checked={theme === t.id}
            aria-label={t.season ? `${t.label}: ${t.season}` : undefined}
            className={`chip ${t.season ? 'seasonal' : ''} ${theme === t.id ? 'on' : ''}`}
            onClick={() => onTheme(t.id)}
          >
            {t.label}
            {t.season && <small className="chip-season">{t.season}</small>}
          </button>
        ))}
      </div>

      <div className="stage-wrap">
        <RoomStage
          room="bedroom"
          theme={theme}
          placed={TIDY_BEDROOM}
          lightsOn={lightsOn}
          enabled={false}
          onPlace={() => {}}
          decor={decor}
          decorEdit
          onDecorChange={onDecor}
          onDecorNote={setNote}
          apiRef={api}
        />
        {note && <p className="dress-note" role="status">{note}</p>}
        {decor.length === 0 && !note && <p className="dress-note soft">Drag something from the tray into the room</p>}
      </div>

      <section className="tray" aria-label="Decorations">
        <div className="tray-head">
          <p>
            <b>{themeName(theme)} things</b>
            <span className="tray-count"> {decor.length}/{MAX_DECOR}<span className="tray-count-long"> in the room</span></span>
          </p>
          <button className="btn small secondary" onClick={() => onDecor([])} disabled={!decor.length}>
            Clear room
          </button>
        </div>
        <ul className="tray-items">
          {tray.map((d) => (
            <li key={d.kind}>
              <button
                className="tray-item"
                onPointerDown={(e) => grab(d.kind, e)}
                onClick={(e) => e.preventDefault()}
                aria-label={`${d.name}: drag into the room`}
                disabled={full}
              >
                {pics.get(d.kind) ? <img src={pics.get(d.kind)} alt="" draggable={false} /> : <span className="tray-ph" aria-hidden />}
                <span className="tray-name">{d.name}</span>
                {counts.get(d.kind) ? <span className="tray-badge">{counts.get(d.kind)}</span> : null}
              </button>
            </li>
          ))}
        </ul>
        <p className="tray-tip">Drag a thing into the room. Tap it there to turn it. Drag it back here to put it away.</p>
      </section>
    </div>
  );
}
