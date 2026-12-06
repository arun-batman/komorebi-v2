import { useCallback, useEffect, useRef, useState } from 'react';
import { TatsuArt } from '../ui/art';
import { GameShell, INK, ellipse, inkPath, useBest, useCanvasSize } from './GameShell';
import { BROOM_RADIUS, ROUND_SECONDS, spawnDust, sweep, type Dust, type Pt } from './tatsuLogic';

type Phase = 'ready' | 'play' | 'over';

interface Puff {
  x: number;
  y: number;
  t: number;
  gold: boolean;
}

export function Tatsu({ onBack }: { onBack: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useCanvasSize(canvas);
  const [phase, setPhase] = useState<Phase>('ready');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [mood, setMood] = useState<'happy' | 'cheer' | 'wow'>('happy');
  const [best, submitBest] = useBest('tatsu');
  const [newBest, setNewBest] = useState(false);

  const g = useRef({
    dust: [] as Dust[],
    puffs: [] as Puff[],
    broom: { x: 200, y: 200 } as Pt,
    last: null as Pt | null,
    keys: new Set<string>(),
    score: 0,
    time: ROUND_SECONDS,
    phase: 'ready' as Phase,
    moodTimer: 0,
    swish: 0,
  });

  const rand = useRef(Math.random);

  // Fill the floor whenever the stage size changes (and on first show).
  useEffect(() => {
    const s = g.current;
    if (s.phase !== 'play' && size.w > 1) {
      s.dust = spawnDust(16, size.w, size.h, rand.current);
      s.broom = { x: size.w * 0.6, y: size.h * 0.45 };
    }
  }, [size.w, size.h]);

  const start = useCallback(() => {
    const s = g.current;
    s.dust = spawnDust(16, size.w, size.h, rand.current);
    s.puffs = [];
    s.score = 0;
    s.time = ROUND_SECONDS;
    s.phase = 'play';
    s.last = null;
    setScore(0);
    setTimeLeft(ROUND_SECONDS);
    setNewBest(false);
    setMood('happy');
    setPhase('play');
  }, [size.w, size.h]);

  const moveBroom = useCallback((p: Pt) => {
    const s = g.current;
    const prev = s.last ?? p;
    s.broom = p;
    s.last = p;
    if (s.phase !== 'play') return;
    s.swish = Math.min(1, s.swish + Math.hypot(p.x - prev.x, p.y - prev.y) / 60);
    const res = sweep(s.dust, prev, p, BROOM_RADIUS);
    if (res.cleared.length) {
      s.dust = res.dust;
      s.score += res.points;
      for (const d of res.cleared) s.puffs.push({ x: d.x, y: d.y, t: 0, gold: d.sparkle });
      setScore(s.score);
      setMood(res.cleared.some((d) => d.sparkle) ? 'wow' : 'cheer');
      s.moodTimer = 0.7;
    } else s.dust = res.dust;
  }, []);

  // Pointer: the broom follows the mouse or finger and sweeps as it moves.
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const local = (e: PointerEvent): Pt => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const down = (e: PointerEvent) => {
      c.setPointerCapture(e.pointerId);
      g.current.last = local(e);
      g.current.broom = local(e);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.buttons === 0) return;
      moveBroom(local(e));
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') g.current.last = null;
    };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    return () => {
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up);
    };
  }, [moveBroom]);

  // Keyboard: arrows / WASD sweep the broom around.
  useEffect(() => {
    const keys = g.current.keys;
    const dn = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', ' '].includes(k)) {
        e.preventDefault();
        if (k === ' ' && g.current.phase !== 'play') start();
        keys.add(k);
      }
      if (k === 'enter' && g.current.phase !== 'play') start();
    };
    const upk = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', dn);
    window.addEventListener('keyup', upk);
    return () => {
      window.removeEventListener('keydown', dn);
      window.removeEventListener('keyup', upk);
    };
  }, [start]);

  // Main loop: timer, keyboard motion, waves, drawing.
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    let raf = 0;
    let last = performance.now();
    let shownSecond = ROUND_SECONDS;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = g.current;
      const { w, h, dpr } = size;
      if (s.phase === 'play') {
        s.time -= dt;
        const sec = Math.max(0, Math.ceil(s.time));
        if (sec !== shownSecond) {
          shownSecond = sec;
          setTimeLeft(sec);
        }
        const k = s.keys;
        const vx = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0);
        const vy = (k.has('arrowdown') || k.has('s') ? 1 : 0) - (k.has('arrowup') || k.has('w') ? 1 : 0);
        if (vx || vy) {
          const sp = 460 * dt;
          const p = { x: Math.max(10, Math.min(w - 10, s.broom.x + vx * sp)), y: Math.max(10, Math.min(h - 10, s.broom.y + vy * sp)) };
          s.last = s.broom;
          moveBroom(p);
        }
        if (s.dust.length < 6) s.dust.push(...spawnDust(10, w, h, rand.current, 0.12));
        if (s.time <= 0) {
          s.phase = 'over';
          setPhase('over');
          setNewBest(submitBest(s.score));
          setMood('cheer');
        }
      }
      if (s.moodTimer > 0) {
        s.moodTimer -= dt;
        if (s.moodTimer <= 0 && s.phase === 'play') setMood('happy');
      }
      s.swish = Math.max(0, s.swish - dt * 2.5);
      for (const p of s.puffs) p.t += dt;
      s.puffs = s.puffs.filter((p) => p.t < 0.6);

      if (w < 40 || h < 40) {
        raf = requestAnimationFrame(frame);
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFloor(ctx, w, h);
      for (const d of s.dust) drawDust(ctx, d, now / 1000);
      for (const p of s.puffs) drawPuff(ctx, p);
      drawBroom(ctx, s.broom, s.swish, now / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [size, moveBroom, submitBest]);

  const overlay =
    phase === 'ready' ? (
      <>
        <TatsuArt className="card-art bob" />
        <h2>Sweep for Tatsu</h2>
        <button className="btn big primary" onClick={start} autoFocus>
          Start sweeping
        </button>
      </>
    ) : phase === 'over' ? (
      <>
        <TatsuArt className="card-art bob" mood="cheer" />
        <h2>{newBest ? 'New best!' : 'Tatsu is delighted!'}</h2>
        <p className="big-score">{score}</p>
        <div className="card-actions">
          <button className="btn big primary" onClick={start} autoFocus>
            Sweep again
          </button>
          <button className="btn big secondary" onClick={onBack}>
            Back to rewards
          </button>
        </div>
      </>
    ) : null;

  return (
    <GameShell
      title="Sweep for Tatsu"
      backLabel="Rewards"
      onBack={onBack}
      hud={[
        { label: 'Score', value: score },
        { label: 'Time', value: timeLeft },
        { label: 'Best', value: best },
      ]}
      overlay={overlay}
    >
      <canvas ref={canvas} className="game-canvas tatsu-canvas" />
      <div className={`tatsu-buddy ${mood}`} aria-hidden>
        <TatsuArt mood={mood} />
      </div>
    </GameShell>
  );
}

/* ---------- drawing ---------- */

function drawFloor(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#f4dcb6';
  ctx.fillRect(0, 0, w, h);
  const row = 54;
  for (let y = 0, i = 0; y < h; y += row, i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.16)' : 'rgba(180,120,60,0.06)';
    ctx.fillRect(0, y, w, row);
    ctx.strokeStyle = 'rgba(59,51,64,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    const off = (i * 173) % 260;
    for (let x = off; x < w; x += 260) {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + row);
    }
    ctx.stroke();
  }
  const rx = Math.max(40, Math.min(w * 0.3, 320));
  const ry = Math.max(30, Math.min(h * 0.28, 170));
  ellipse(ctx, w * 0.58, h * 0.52, rx, ry, '#ffd7a8', 3);
  ctx.beginPath();
  ctx.ellipse(w * 0.58, h * 0.52, rx - 16, ry - 16, 0, 0, Math.PI * 2);
  ctx.setLineDash([8, 10]);
  ctx.strokeStyle = 'rgba(232,113,79,0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawDust(ctx: CanvasRenderingContext2D, d: Dust, t: number) {
  if (d.sparkle) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(Math.sin(t * 3 + d.seed * 6) * 0.3);
    const r = d.r + Math.sin(t * 6 + d.seed) * 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    inkPath(ctx, '#ffd35c', 2.5);
    ctx.restore();
    return;
  }
  const wob = Math.sin(t * 2 + d.seed * 10) * 1.2;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = d.r * (i % 2 ? 0.82 : 1.08) + wob;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr * 0.85;
    if (i) ctx.quadraticCurveTo(Math.cos(a - Math.PI / n) * rr * 1.2, Math.sin(a - Math.PI / n) * rr, px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  inkPath(ctx, '#d6d0dc', 2.5);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-d.r * 0.3, -d.r * 0.1, Math.max(1.6, d.r * 0.12), 0, Math.PI * 2);
  ctx.arc(d.r * 0.3, -d.r * 0.1, Math.max(1.6, d.r * 0.12), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPuff(ctx: CanvasRenderingContext2D, p: Puff) {
  const k = p.t / 0.6;
  ctx.globalAlpha = 1 - k;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = 10 + k * 30;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 6 * (1 - k) + 2, 0, Math.PI * 2);
    ctx.fillStyle = p.gold ? '#ffd35c' : '#ffffff';
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBroom(ctx: CanvasRenderingContext2D, b: Pt, swish: number, t: number) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(-0.35 + Math.sin(t * 18) * 0.12 * swish);
  // Handle
  ctx.beginPath();
  ctx.roundRect(-5, -96, 10, 76, 5);
  inkPath(ctx, '#c99a6b', 3);
  // Band
  ctx.beginPath();
  ctx.roundRect(-14, -26, 28, 10, 4);
  inkPath(ctx, '#e8574c', 3);
  // Bristles
  ctx.beginPath();
  ctx.moveTo(-14, -16);
  ctx.lineTo(14, -16);
  ctx.lineTo(26, 16);
  ctx.quadraticCurveTo(0, 24, -26, 16);
  ctx.closePath();
  inkPath(ctx, '#f2c14e', 3);
  ctx.strokeStyle = 'rgba(59,51,64,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const x of [-12, -4, 4, 12]) {
    ctx.moveTo(x * 0.6, -12);
    ctx.lineTo(x * 1.4, 14);
  }
  ctx.stroke();
  ctx.restore();
  if (swish > 0.05) {
    ctx.strokeStyle = `rgba(255,255,255,${swish * 0.8})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(b.x, b.y + 6, BROOM_RADIUS, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
}
