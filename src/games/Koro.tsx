import { useCallback, useEffect, useRef, useState } from 'react';
import { KoroArt } from '../ui/art';
import { GameShell, INK, ellipse, inkPath, roundRect, useBest, useCanvasSize } from './GameShell';
import { HEARTS, KORO_X, hop, newKoro, step, type Entity, type KoroState } from './koroLogic';

type Phase = 'ready' | 'play' | 'paused' | 'over';

const COAT = '#f29a4a';
const CREAM = '#fff1dc';

export function Koro({ onBack }: { onBack: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useCanvasSize(canvas);
  const [phase, setPhase] = useState<Phase>('ready');
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(HEARTS);
  const [best, submitBest] = useBest('koro');
  const [newBest, setNewBest] = useState(false);
  const st = useRef<KoroState>(newKoro());
  const phaseRef = useRef<Phase>('ready');

  const setP = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  const start = useCallback(() => {
    st.current = newKoro();
    setScore(0);
    setHearts(HEARTS);
    setNewBest(false);
    phaseRef.current = 'play';
    setPhase('play');
  }, []);

  const doHop = useCallback(() => {
    if (phaseRef.current === 'play') hop(st.current);
  }, []);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'play') setP('paused');
    else if (phaseRef.current === 'paused') setP('play');
  }, []);

  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ' || k === 'arrowup' || k === 'w') {
        e.preventDefault();
        if (phaseRef.current === 'play') doHop();
        else if (phaseRef.current === 'ready' || phaseRef.current === 'over') start();
      }
      if (k === 'p' || k === 'escape') {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', dn);
    return () => window.removeEventListener('keydown', dn);
  }, [doHop, start, togglePause]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const down = (e: PointerEvent) => {
      e.preventDefault();
      doHop();
    };
    c.addEventListener('pointerdown', down);
    return () => c.removeEventListener('pointerdown', down);
  }, [doHop]);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    let raf = 0;
    let last = performance.now();
    let shownScore = -1;
    let shownHearts = -1;
    const rand = Math.random;
    const frame = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const scale = Math.min(size.h / 360, size.w / 430, 1.5);
      const W = size.w / scale;
      const H = size.h / scale;
      const s = st.current;
      if (phaseRef.current === 'play') {
        step(s, dt, W, rand);
        const sc = Math.floor(s.score);
        if (sc !== shownScore) {
          shownScore = sc;
          setScore(sc);
        }
        if (s.hearts !== shownHearts) {
          shownHearts = s.hearts;
          setHearts(s.hearts);
        }
        if (s.over) {
          setNewBest(submitBest(Math.floor(s.score)));
          setP('over');
        }
      }
      ctx.setTransform(size.dpr * scale, 0, 0, size.dpr * scale, 0, 0);
      const floorY = H - 70;
      drawHall(ctx, W, H, floorY, s.scroll, now / 1000);
      for (const e of s.entities) drawEntity(ctx, e, floorY, now / 1000);
      const running = phaseRef.current === 'play' && s.onGround;
      const blink = s.inv > 0 && Math.floor(s.inv * 10) % 2 === 0;
      if (!blink) drawKoro(ctx, KORO_X, floorY - s.y, running ? s.scroll / 18 : 0, !s.onGround, s.bounce);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [size, submitBest]);

  const heartIcons = (
    <span className="hearts" aria-label={`${hearts} hearts`}>
      {Array.from({ length: HEARTS }, (_, i) => (
        <span key={i} className={i < hearts ? 'heart full' : 'heart'}>
          ♥
        </span>
      ))}
    </span>
  );

  const overlay =
    phase === 'ready' ? (
      <>
        <KoroArt className="card-art bob" />
        <h2>Koro's Tidy Run</h2>
        <button className="btn big primary" onClick={start} autoFocus>
          Start running
        </button>
      </>
    ) : phase === 'paused' ? (
      <>
        <KoroArt className="card-art" />
        <h2>Paused</h2>
        <div className="card-actions">
          <button className="btn big primary" onClick={togglePause} autoFocus>
            Keep running
          </button>
          <button className="btn big secondary" onClick={onBack}>
            Back to rewards
          </button>
        </div>
      </>
    ) : phase === 'over' ? (
      <>
        <KoroArt className="card-art bob" />
        <h2>{newBest ? 'New best!' : 'Good run, Koro!'}</h2>
        <p className="big-score">{score}</p>
        <div className="card-actions">
          <button className="btn big primary" onClick={start} autoFocus>
            Run again
          </button>
          <button className="btn big secondary" onClick={onBack}>
            Back to rewards
          </button>
        </div>
      </>
    ) : null;

  return (
    <GameShell
      title="Koro's Tidy Run"
      backLabel="Rewards"
      onBack={onBack}
      hud={[
        { label: 'Score', value: score },
        { label: 'Hearts', value: heartIcons },
        { label: 'Best', value: best },
      ]}
      overlay={overlay}
      stageClass="koro-stage"
      footer={
        <>
          <button className="btn secondary pause-btn" onClick={togglePause} disabled={phase !== 'play' && phase !== 'paused'}>
            {phase === 'paused' ? 'Resume' : 'Pause'}
          </button>
          <button
          className="btn hop-btn primary"
          onPointerDown={(e) => {
            e.preventDefault();
            doHop();
          }}
          disabled={phase !== 'play'}
        >
          Hop
          </button>
        </>
      }
    >
      <canvas ref={canvas} className="game-canvas koro-canvas" />
    </GameShell>
  );
}

/* ---------- drawing ---------- */

function drawHall(ctx: CanvasRenderingContext2D, W: number, H: number, floorY: number, scroll: number, t: number) {
  ctx.fillStyle = '#fbf1df';
  ctx.fillRect(0, 0, W, H);

  // Shoji screens with wooden posts (slow parallax).
  const panelW = 150;
  const top = Math.max(40, floorY - 340);
  const bottom = floorY - 14;
  const off = -((scroll * 0.35) % panelW);
  for (let x = off - panelW; x < W + panelW; x += panelW) {
    roundRect(ctx, x + 10, top, panelW - 20, bottom - top, 4, '#fffaf0', 3);
    ctx.strokeStyle = '#c99a6b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const cols = 3;
    const rows = Math.max(3, Math.round((bottom - top) / 50));
    for (let i = 1; i < cols; i++) {
      const xx = x + 10 + ((panelW - 20) * i) / cols;
      ctx.moveTo(xx, top + 3);
      ctx.lineTo(xx, bottom - 3);
    }
    for (let j = 1; j < rows; j++) {
      const yy = top + ((bottom - top) * j) / rows;
      ctx.moveTo(x + 12, yy);
      ctx.lineTo(x + panelW - 12, yy);
    }
    ctx.stroke();
    roundRect(ctx, x - 7, top - 10, 14, bottom - top + 20, 3, '#b07a4a', 3);
  }
  // Ceiling beam.
  roundRect(ctx, -10, top - 26, W + 20, 18, 4, '#c99a6b', 3);

  // Paper lanterns (faster parallax).
  const lanW = 300;
  const loff = -((scroll * 0.6) % lanW);
  for (let x = loff + 120; x < W + lanW; x += lanW) {
    const sway = Math.sin(t * 1.6 + x * 0.01) * 0.06;
    ctx.save();
    ctx.translate(x, top - 8);
    ctx.rotate(sway);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 22);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,200,120,0.25)';
    ctx.beginPath();
    ctx.arc(0, 50, 40, 0, Math.PI * 2);
    ctx.fill();
    ellipse(ctx, 0, 50, 22, 28, '#e8574c', 3);
    ctx.strokeStyle = 'rgba(59,51,64,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const dy of [-14, 0, 14]) {
      ctx.moveTo(-20 * Math.cos(Math.asin(dy / 28)), 50 + dy);
      ctx.lineTo(20 * Math.cos(Math.asin(dy / 28)), 50 + dy);
    }
    ctx.stroke();
    roundRect(ctx, -10, 18, 20, 8, 2, '#3b3340', 2);
    roundRect(ctx, -10, 74, 20, 8, 2, '#3b3340', 2);
    ctx.restore();
  }

  // Skirting and tatami floor.
  roundRect(ctx, -10, floorY - 12, W + 20, 12, 2, '#b07a4a', 3);
  ctx.fillStyle = '#d9d79a';
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.strokeStyle = 'rgba(120,120,50,0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let y = floorY + 8; y < H; y += 6) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#5d7a4e';
  ctx.fillRect(0, floorY, W, 7);
  const matW = 180;
  const moff = -(scroll % matW);
  for (let x = moff; x < W + matW; x += matW) ctx.fillRect(x, floorY, 7, H - floorY);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(W, floorY);
  ctx.stroke();
}

function drawEntity(ctx: CanvasRenderingContext2D, e: Entity, floorY: number, t: number) {
  const x = e.x;
  const by = floorY - e.lift;
  const bob = e.lift > 0 ? Math.sin(t * 4 + e.id) * 3 : 0;
  switch (e.kind) {
    case 'sock': {
      ctx.save();
      ctx.translate(x, by - 16 + bob);
      ctx.beginPath();
      ctx.moveTo(-6, -14);
      ctx.lineTo(6, -14);
      ctx.lineTo(6, 4);
      ctx.quadraticCurveTo(16, 4, 16, 10);
      ctx.quadraticCurveTo(16, 16, 6, 16);
      ctx.lineTo(-2, 16);
      ctx.quadraticCurveTo(-6, 16, -6, 10);
      ctx.closePath();
      inkPath(ctx, '#ffffff', 2.5);
      ctx.fillStyle = '#e8574c';
      ctx.fillRect(-5, -8, 10, 4);
      ctx.fillRect(-5, -1, 10, 3);
      ctx.restore();
      break;
    }
    case 'ball':
      ellipse(ctx, x, by - 14 + bob, 14, 14, '#ffcf4a', 2.5);
      ctx.strokeStyle = '#ef6a5b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, by - 14 + bob, 9, -0.6, 1.4);
      ctx.stroke();
      break;
    case 'book':
      roundRect(ctx, x - 17, by - 28 + bob, 34, 26, 3, '#4f8ee0', 2.5);
      roundRect(ctx, x - 12, by - 24 + bob, 24, 8, 2, '#fff3d1', 2);
      break;
    case 'cushion':
      roundRect(ctx, x - e.w / 2, by - e.h, e.w, e.h, 9, '#9a6fc4', 3);
      ellipse(ctx, x, by - e.h + 3, 5, 3, '#ffd76a', 2);
      break;
    case 'plant':
      ellipse(ctx, x - 8, by - 44, 10, 18, '#6cbf6a', 2.5, -0.4);
      ellipse(ctx, x + 9, by - 46, 10, 18, '#7ccf76', 2.5, 0.4);
      ellipse(ctx, x, by - 52, 9, 16, '#5fb35d', 2.5);
      ctx.beginPath();
      ctx.moveTo(x - 20, by - 30);
      ctx.lineTo(x + 20, by - 30);
      ctx.lineTo(x + 15, by);
      ctx.lineTo(x - 15, by);
      ctx.closePath();
      inkPath(ctx, '#e8a06a', 3);
      break;
    case 'chest':
      roundRect(ctx, x - e.w / 2, by - e.h, e.w, e.h, 6, '#c98a52', 3);
      roundRect(ctx, x - e.w / 2 - 2, by - e.h - 4, e.w + 4, 14, 6, '#b07a42', 3);
      roundRect(ctx, x - 6, by - e.h + 8, 12, 12, 3, '#ffd35c', 2);
      break;
    case 'puddle':
      ellipse(ctx, x, by - 3, e.w / 2, 7, '#8fd3f4', 2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(x - 12, by - 5, 10, 2, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
}

/** Koro: a round Shiba puppy, facing right. (x, y) is the floor point under the body. */
function drawKoro(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number, air: boolean, bounce: number) {
  ctx.save();
  ctx.translate(x, y);
  const squash = bounce > 0 ? 1 + bounce * 0.3 : 1;
  ctx.scale(1 / squash, squash);
  const legs: [number, number][] = [[-20, 0], [-8, Math.PI], [14, Math.PI], [26, 0]];
  // Far legs first (darker), then near legs.
  legs.forEach(([lx, ph], i) => {
    const swing = air ? (i < 2 ? -5 : 5) : Math.sin(phase + ph) * 6;
    const lift = air ? 4 : Math.max(0, Math.cos(phase + ph)) * 4;
    const near = i % 2 === 1;
    ctx.beginPath();
    ctx.roundRect(lx - 5 + swing * 0.4, -20, 10, 18 - lift, 5);
    inkPath(ctx, near ? COAT : '#e27d2f', 2.5);
    ellipse(ctx, lx + swing, -3 - lift, 7, 4.5, CREAM, 2.5);
  });
  // Curled tail.
  ctx.beginPath();
  ctx.moveTo(-28, -32);
  ctx.bezierCurveTo(-48, -40, -46, -64, -30, -60);
  ctx.bezierCurveTo(-20, -58, -24, -46, -32, -48);
  ctx.bezierCurveTo(-26, -42, -22, -38, -22, -34);
  ctx.closePath();
  inkPath(ctx, COAT, 3);
  ellipse(ctx, -33, -54, 5, 4, CREAM, 0);
  // Body and belly.
  ellipse(ctx, 0, -28, 32, 18, COAT, 3);
  ellipse(ctx, 6, -20, 18, 8, CREAM, 0);
  // Collar.
  ctx.save();
  ctx.translate(20, -38);
  ctx.rotate(0.5);
  roundRect(ctx, -4, -14, 8, 26, 4, '#e2553f', 2.5);
  ctx.restore();
  ellipse(ctx, 24, -28, 4, 4, '#ffd35c', 2);
  // Ears.
  ctx.beginPath();
  ctx.moveTo(18, -64);
  ctx.lineTo(20, -84);
  ctx.lineTo(32, -68);
  ctx.closePath();
  inkPath(ctx, COAT, 3);
  ctx.beginPath();
  ctx.moveTo(34, -68);
  ctx.lineTo(44, -84);
  ctx.lineTo(48, -62);
  ctx.closePath();
  inkPath(ctx, COAT, 3);
  ctx.fillStyle = '#ffb38a';
  ctx.beginPath();
  ctx.moveTo(22, -67);
  ctx.lineTo(23, -78);
  ctx.lineTo(29, -69);
  ctx.closePath();
  ctx.moveTo(38, -68);
  ctx.lineTo(43, -78);
  ctx.lineTo(45, -65);
  ctx.closePath();
  ctx.fill();
  // Head.
  ellipse(ctx, 34, -50, 23, 21, COAT, 3);
  // Cream cheeks + short muzzle.
  ctx.beginPath();
  ctx.ellipse(40, -40, 17, 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ellipse(ctx, 50, -44, 9, 7, CREAM, 2.5);
  ellipse(ctx, 56, -47, 3.6, 2.8, INK, 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(52, -41);
  ctx.quadraticCurveTo(54, -37, 58, -39);
  ctx.stroke();
  // Big eye with highlights.
  ellipse(ctx, 40, -54, 5, 6.2, INK, 0);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(41.8, -56.4, 2.1, 0, Math.PI * 2);
  ctx.arc(38.6, -51.5, 1, 0, Math.PI * 2);
  ctx.fill();
  // Blush.
  ctx.fillStyle = 'rgba(255,140,170,0.75)';
  ctx.beginPath();
  ctx.ellipse(34, -42, 5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
