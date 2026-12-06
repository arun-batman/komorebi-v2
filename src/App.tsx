import { useCallback, useEffect, useRef, useState } from 'react';
import {
  emptyProgress,
  hasStarted,
  isHouseDone,
  loadProgress,
  placeItem,
  rewardsOpen,
  saveProgress,
  shouldCelebrate,
  type Progress,
  type RewardId,
} from './game/progress';
import { ROOMS, ROOM_ORDER, type RoomId } from './game/rooms';
import type { BedroomTheme } from './three/furniture';
import { RoomScreen } from './screens/RoomScreen';
import { Dance, Dress, Home, House, Rewards } from './screens/Simple';
import { Tatsu } from './games/Tatsu';
import { Koro } from './games/Koro';

type Screen =
  | { name: 'home' }
  | { name: 'house' }
  | { name: 'room'; room: RoomId }
  | { name: 'dance' }
  | { name: 'rewards' }
  | { name: 'dress' }
  | { name: 'tatsu' }
  | { name: 'koro' };

const THEME_KEY = 'komorebi.theme.v1';

function loadTheme(): BedroomTheme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'princess' || t === 'space' ? t : 'classic';
  } catch {
    return 'classic';
  }
}

declare global {
  interface Window {
    __komorebi?: { fill: (count: number) => void; reset: () => void };
  }
}

export function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [lastRoom, setLastRoom] = useState<RoomId>('bedroom');
  const [lightsOn, setLightsOn] = useState(true);
  const [theme, setTheme] = useState<BedroomTheme>(loadTheme);
  const celebrateTimer = useRef<number | undefined>(undefined);

  useEffect(() => saveProgress(progress), [progress]);
  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const go = useCallback((s: Screen) => {
    if (s.name === 'room') setLastRoom(s.room);
    setScreen(s);
    window.scrollTo(0, 0);
  }, []);

  // When the last item in the house goes back, the dogs dance, then the full reward choice opens.
  useEffect(() => {
    if (!shouldCelebrate(progress) || screen.name !== 'room') return;
    celebrateTimer.current = window.setTimeout(() => go({ name: 'dance' }), 900);
    return () => window.clearTimeout(celebrateTimer.current);
  }, [progress, screen.name, go]);

  const onPlace = useCallback((room: RoomId, id: string) => {
    setProgress((p) => placeItem(p, room, id));
  }, []);

  const finishDance = useCallback(() => {
    setProgress((p) => ({ ...p, celebrated: true }));
    go({ name: 'rewards' });
  }, [go]);

  const pickReward = (r: RewardId) => go({ name: r });

  // Dev-only helpers for playtesting long paths quickly.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__komorebi = {
      fill: (count: number) =>
        setProgress((p) => {
          let next = p;
          let left = count;
          for (const r of ROOM_ORDER)
            for (const it of ROOMS[r].items) {
              if (left <= 0) break;
              if (!next.placed[r].includes(it.id)) {
                next = placeItem(next, r, it.id);
                left--;
              }
            }
          return next;
        }),
      reset: () => setProgress(emptyProgress()),
    };
  }, []);

  switch (screen.name) {
    case 'home':
      return (
        <Home
          started={hasStarted(progress)}
          onStart={() => go({ name: 'house' })}
          onRestart={() => {
            setProgress(emptyProgress());
            go({ name: 'house' });
          }}
        />
      );
    case 'house':
      return (
        <House
          progress={progress}
          onRoom={(room) => go({ name: 'room', room })}
          onHome={() => go({ name: 'home' })}
          onRewards={rewardsOpen(progress) ? () => go({ name: 'rewards' }) : undefined}
        />
      );
    case 'room':
      return (
        <RoomScreen
          room={screen.room}
          progress={progress}
          theme={theme}
          lightsOn={lightsOn}
          onToggleLights={() => setLightsOn((v) => !v)}
          onPlace={onPlace}
          onHouse={() => go({ name: 'house' })}
          onRoom={(room) => go({ name: 'room', room })}
          onRewards={() => go({ name: 'rewards' })}
          onContinue={() => setProgress((p) => ({ ...p, keepCleaning: true }))}
        />
      );
    case 'dance':
      return <Dance onDone={finishDance} />;
    case 'rewards': {
      const done = isHouseDone(progress);
      return (
        <Rewards
          progress={progress}
          onPick={pickReward}
          backLabel={done ? 'House' : 'Continue cleaning'}
          onBack={() => {
            if (done) go({ name: 'house' });
            else {
              setProgress((p) => ({ ...p, keepCleaning: true }));
              go({ name: 'room', room: lastRoom });
            }
          }}
        />
      );
    }
    case 'dress':
      return (
        <Dress
          progress={progress}
          theme={theme}
          onTheme={setTheme}
          lightsOn={lightsOn}
          onToggleLights={() => setLightsOn((v) => !v)}
          onPlace={(id) => onPlace('bedroom', id)}
          onBack={() => go({ name: 'rewards' })}
        />
      );
    case 'tatsu':
      return <Tatsu onBack={() => go({ name: 'rewards' })} />;
    case 'koro':
      return <Koro onBack={() => go({ name: 'rewards' })} />;
  }
}
