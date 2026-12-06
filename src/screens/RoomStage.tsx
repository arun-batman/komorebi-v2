import { useEffect, useMemo, useRef } from 'react';
import { ROOMS, type ItemDef, type RoomId } from '../game/rooms';
import type { BedroomTheme } from '../three/furniture';
import { RoomScene } from '../three/RoomScene';

interface Props {
  room: RoomId;
  theme: BedroomTheme;
  /** This level's things to put back; defaults to every item in the room. */
  items?: ItemDef[];
  placed: string[];
  lightsOn: boolean;
  enabled?: boolean;
  onPlace: (id: string) => void;
}

declare global {
  interface Window {
    __komorebiStage?: RoomScene;
  }
}

/** The one 3D room. House cleanup and Dress the bedroom both render through this. */
export function RoomStage({ room, theme, items, placed, lightsOn, enabled = true, onPlace }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<RoomScene | null>(null);
  const placeRef = useRef(onPlace);
  const placedSet = useMemo(() => new Set(placed), [placed]);
  const defs = items ?? ROOMS[room].items;
  const itemsKey = defs.map((d) => d.id).join(',');
  const initial = useRef({ placedSet, lightsOn, enabled, defs });

  useEffect(() => {
    placeRef.current = onPlace;
  }, [onPlace]);

  useEffect(() => {
    initial.current = { placedSet, lightsOn, enabled, defs };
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
    });
    scene.current = s;
    if (import.meta.env.DEV) window.__komorebiStage = s;
    return () => {
      s.dispose();
      scene.current = null;
    };
  }, [room, theme, itemsKey]);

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
