import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearRoom,
  emptyProgress,
  hasStarted,
  loadProgress,
  rewardsOpen,
  saveProgress,
  unfinishedRooms,
  setLevel,
  shouldCelebrate,
  type Progress,
  type RewardId,
} from './game/progress';
import { ROOM_ORDER, type Level, type RoomId } from './game/rooms';
import { loadDecor, saveDecor, themeAvailable, type BedroomTheme, type DecorByTheme } from './game/decor';
import { RoomScreen } from './screens/RoomScreen';
import { ChooseHero, Dance, Home, House, Rewards } from './screens/Simple';
import { isTimed, loadAge, loadHero, saveAge, saveHero, type Hero } from './game/hero';
import { Dress } from './screens/Dress';
import { Tatsu } from './games/Tatsu';
import { Koro } from './games/Koro';

type Screen =
  | { name: 'home' }
  | { name: 'hero' }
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
    // A season's style once its season is over goes back to Classic (its decorations are kept).
    return themeAvailable(t) ? t : 'classic';
  } catch {
    return 'classic';
  }
}

declare global {
  interface Window {
    __komorebi?: { fill: (rooms: number) => void; reset: () => void };
  }
}

export function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [lightsOn, setLightsOn] = useState(true);
  const [theme, setTheme] = useState<BedroomTheme>(loadTheme);
  const [decor, setDecor] = useState<DecorByTheme>(loadDecor);
  const [hero, setHero] = useState<Hero | null>(loadHero);
  const [age, setAge] = useState<number | null>(loadAge);
  // Until an age is chosen, play it safe with the clock on (the chooser asks before any room).
  const timed = age === null || isTimed(age);
  const celebrateTimer = useRef<number | undefined>(undefined);

  useEffect(() => saveProgress(progress), [progress]);
  useEffect(() => saveDecor(decor), [decor]);
  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const go = useCallback((s: Screen) => {
    setScreen(s);
    window.scrollTo(0, 0);
  }, []);

  // When the last item in the house goes back, the dogs dance, then the full reward choice opens.
  useEffect(() => {
    if (!shouldCelebrate(progress) || (screen.name !== 'room' && screen.name !== 'house')) return;
    celebrateTimer.current = window.setTimeout(() => go({ name: 'dance' }), 900);
    return () => window.clearTimeout(celebrateTimer.current);
  }, [progress, screen.name, go]);

  const onCleared = useCallback((room: RoomId, seconds: number) => {
    setProgress((p) => clearRoom(p, room, seconds));
  }, []);

  const finishDance = useCallback(() => {
    setProgress((p) => ({ ...p, celebrated: { ...p.celebrated, [p.level]: true } }));
    go({ name: 'rewards' });
  }, [go]);

  const pickLevel = useCallback((level: Level) => {
    setProgress((p) => setLevel(p, level));
  }, []);

  const pickReward = (r: RewardId) => go({ name: r });

  // Dev-only helpers for playtesting long paths quickly.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__komorebi = {
      /** Marks the first `rooms` rooms tidy on the current level. */
      fill: (rooms: number) => setProgress((p) => ROOM_ORDER.slice(0, rooms).reduce((acc, r) => clearRoom(acc, r, 30), p)),
      reset: () => setProgress(emptyProgress()),
    };
  }, []);

  switch (screen.name) {
    case 'home':
      return (
        <Home
          started={hasStarted(progress)}
          onStart={() => go({ name: hero && age ? 'house' : 'hero' })}
          onRestart={() => {
            setProgress(emptyProgress());
            // A fresh day: choose who to play as again.
            go({ name: 'hero' });
          }}
        />
      );
    case 'hero':
      return (
        <ChooseHero
          current={hero}
          age={age}
          onPick={(h, a) => {
            setHero(h);
            saveHero(h);
            setAge(a);
            saveAge(a);
            go({ name: 'house' });
          }}
          onBack={() => go({ name: 'home' })}
        />
      );
    case 'house':
      return (
        <House
          progress={progress}
          timed={timed}
          onLevel={pickLevel}
          onRoom={(room) => go({ name: 'room', room })}
          onHome={() => go({ name: 'home' })}
          onRewards={rewardsOpen(progress) ? () => go({ name: 'rewards' }) : undefined}
        />
      );
    case 'room':
      return (
        <RoomScreen
          key={`${screen.room}-${progress.level}`}
          room={screen.room}
          progress={progress}
          theme={theme}
          decor={decor[theme]}
          lightsOn={lightsOn}
          hero={hero ?? 'boy'}
          timed={timed}
          onToggleLights={() => setLightsOn((v) => !v)}
          onCleared={onCleared}
          onHouse={() => go({ name: 'house' })}
          onRoom={(room) => go({ name: 'room', room })}
          onRewards={() => go({ name: 'rewards' })}
          onLevel={(level) => {
            pickLevel(level);
            go({ name: 'room', room: 'bedroom' });
          }}
        />
      );
    case 'dance':
      return <Dance onDone={finishDance} />;
    case 'rewards': {
      const done = progress.best > 0;
      return (
        <Rewards
          progress={progress}
          onPick={pickReward}
          backLabel={done ? 'House' : 'Continue cleaning'}
          onBack={() => {
            const next = unfinishedRooms(progress)[0];
            go(done || !next ? { name: 'house' } : { name: 'room', room: next });
          }}
        />
      );
    }
    case 'dress':
      return (
        <Dress
          theme={theme}
          onTheme={setTheme}
          decor={decor[theme]}
          onDecor={(pieces) => setDecor((d) => ({ ...d, [theme]: pieces }))}
          lightsOn={lightsOn}
          onToggleLights={() => setLightsOn((v) => !v)}
          onBack={() => go({ name: 'rewards' })}
        />
      );
    case 'tatsu':
      return <Tatsu onBack={() => go({ name: 'rewards' })} />;
    case 'koro':
      return <Koro onBack={() => go({ name: 'rewards' })} />;
  }
}
