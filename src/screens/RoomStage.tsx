import { useEffect, useMemo, useRef } from 'react';
import type { RoomId } from '../game/rooms';
import type { BedroomTheme } from '../three/furniture';
import { RoomScene } from '../three/RoomScene';

interface Props {
  room: RoomId;
  theme: BedroomTheme;
  placed: string[];
  lightsOn: boolean;
  onPlace: (id: string) => void;
}

declare global {
  interface Window {
    __komorebiStage?: RoomScene;
  }
}

/** The one 3D room. House cleanup and Dress the bedroom both render through this. */
export function RoomStage({ room, theme, placed, lightsOn, onPlace }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<RoomScene | null>(null);
  const placeRef = useRef(onPlace);
  const placedSet = useMemo(() => new Set(placed), [placed]);
  const initial = useRef({ placedSet, lightsOn });

  useEffect(() => {
    placeRef.current = onPlace;
  }, [onPlace]);

  useEffect(() => {
    initial.current = { placedSet, lightsOn };
  });

  useEffect(() => {
    if (!host.current) return;
    const s = new RoomScene(host.current, {
      room,
      theme,
      placed: initial.current.placedSet,
      lightsOn: initial.current.lightsOn,
      onPlace: (id) => placeRef.current(id),
    });
    scene.current = s;
    if (import.meta.env.DEV) window.__komorebiStage = s;
    return () => {
      s.dispose();
      scene.current = null;
    };
  }, [room, theme]);

  useEffect(() => {
    scene.current?.setPlaced(placedSet);
  }, [placedSet]);

  useEffect(() => {
    scene.current?.setLights(lightsOn);
  }, [lightsOn]);

  return <div ref={host} className={`stage ${lightsOn ? 'lights-on' : 'lights-off'}`} data-room={room} />;
}
