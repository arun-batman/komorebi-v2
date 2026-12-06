import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import type { DecorPiece } from '../game/decor';
import { ROOMS, type ItemDef, type RoomId } from '../game/rooms';
import type { BedroomTheme } from '../three/furniture';
import { RoomScene } from '../three/RoomScene';
import type { SpeakerId } from '../game/talk';
import type { Hero } from '../game/hero';

interface Props {
  room: RoomId;
  theme: BedroomTheme;
  /** This level's things to put back; defaults to every item in the room. */
  items?: ItemDef[];
  placed: string[];
  lightsOn: boolean;
  enabled?: boolean;
  onPlace: (id: string) => void;
  /** Bedroom decorations to show. */
  decor?: DecorPiece[];
  /** Dress the bedroom: decorations can be placed, moved and put away. */
  decorEdit?: boolean;
  onDecorChange?: (pieces: DecorPiece[]) => void;
  onDecorNote?: (text: string) => void;
  /** Someone in the room was tapped. */
  onTalk?: (speaker: SpeakerId) => void;
  /** The player's character (the tidy-up game only). */
  hero?: Hero;
  /** Gives the screen the live scene, e.g. to start dragging a piece from the tray. */
  apiRef?: MutableRefObject<RoomScene | null>;
}

declare global {
  interface Window {
    __komorebiStage?: RoomScene;
  }
}

/** The one 3D room. House cleanup and Dress the bedroom both render through this. */
export function RoomStage({ room, theme, items, placed, lightsOn, enabled = true, onPlace, decor, decorEdit = false, onDecorChange, onDecorNote, onTalk, hero, apiRef }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<RoomScene | null>(null);
  const placeRef = useRef(onPlace);
  const decorRef = useRef(onDecorChange);
  const noteRef = useRef(onDecorNote);
  const talkRef = useRef(onTalk);
  const placedSet = useMemo(() => new Set(placed), [placed]);
  const defs = items ?? ROOMS[room].items;
  const itemsKey = defs.map((d) => d.id).join(',');
  const initial = useRef({ placedSet, lightsOn, enabled, defs, decor });

  useEffect(() => {
    placeRef.current = onPlace;
    decorRef.current = onDecorChange;
    noteRef.current = onDecorNote;
    talkRef.current = onTalk;
  }, [onPlace, onDecorChange, onDecorNote, onTalk]);

  useEffect(() => {
    initial.current = { placedSet, lightsOn, enabled, defs, decor };
  });

  useEffect(() => {
    if (!host.current) return;
    const s = new RoomScene(host.current, {
      room,
      theme,
      items: initial.current.defs,
      placed: initial.current.placedSet,
      lightsOn: initial.current.lightsOn,
      enabled: initial.current.enabled,
      onPlace: (id) => placeRef.current(id),
      decor: initial.current.decor,
      decorEdit,
      onDecorChange: (pieces) => decorRef.current?.(pieces),
      onDecorNote: (text) => noteRef.current?.(text),
      onTalk: (who) => talkRef.current?.(who),
      hero,
    });
    scene.current = s;
    if (apiRef) apiRef.current = s;
    if (import.meta.env.DEV) window.__komorebiStage = s;
    return () => {
      s.dispose();
      scene.current = null;
      if (apiRef) apiRef.current = null;
    };
  }, [room, theme, itemsKey, decorEdit, hero, apiRef]);

  useEffect(() => {
    if (decor) scene.current?.setDecor(decor);
  }, [decor]);

  useEffect(() => {
    scene.current?.setPlaced(placedSet);
  }, [placedSet]);

  useEffect(() => {
    scene.current?.setLights(lightsOn);
  }, [lightsOn]);

  useEffect(() => {
    scene.current?.setEnabled(enabled);
  }, [enabled]);

  return <div ref={host} className={`stage ${lightsOn ? 'lights-on' : 'lights-off'}`} data-room={room} />;
}
