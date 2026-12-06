import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

export interface Hud {
  label: string;
  value: ReactNode;
}

interface Props {
  title: string;
  backLabel: string;
  onBack: () => void;
  hud: Hud[];
  overlay?: ReactNode;
  stageClass?: string;
  footer?: ReactNode;
  children: ReactNode;
}

/** Shared chrome for the reward games: header, score pills, stage, overlay card. */
export function GameShell({ title, backLabel, onBack, hud, overlay, stageClass = '', footer, children }: Props) {
  return (
    <div className="screen game">
      <header className="bar">
        <button className="btn ghost" onClick={onBack} aria-label={backLabel}>
          <span aria-hidden>←</span> <span className="back-label">{backLabel}</span>
        </button>
        <h1 className="bar-title">{title}</h1>
        <div className="bar-actions">
          {hud.map((h) => (
            <span className="pill" key={h.label}>
              <span className="pill-label">{h.label}</span>
              <span className="pill-value">{h.value}</span>
            </span>
          ))}
        </div>
      </header>
      <div className={`game-stage ${stageClass}`}>
        {children}
        {overlay && (
          <div className="game-overlay">
            <div className="card game-card">{overlay}</div>
          </div>
        )}
      </div>
      {footer && <div className="game-footer">{footer}</div>}
    </div>
  );
}

/** Keeps a canvas sized to its parent at device resolution. */
export function useCanvasSize(ref: RefObject<HTMLCanvasElement | null>) {
  const [size, setSize] = useState({ w: 1, h: 1, dpr: 1 });
  useEffect(() => {
    const c = ref.current;
    const parent = c?.parentElement;
    if (!c || !parent) return;
    const ro = new ResizeObserver(() => {
      const r = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      c.width = w * dpr;
      c.height = h * dpr;
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      setSize({ w, h, dpr });
    });
    ro.observe(parent);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

export function useBest(key: string): [number, (score: number) => boolean] {
  const storageKey = `komorebi.best.${key}`;
  const [best, setBest] = useState(() => {
    try {
      return Number(localStorage.getItem(storageKey)) || 0;
    } catch {
      return 0;
    }
  });
  const bestRef = useRef(best);
  const submit = useCallback((score: number) => {
    if (score <= bestRef.current) return false;
    bestRef.current = score;
    setBest(score);
    try {
      localStorage.setItem(storageKey, String(score));
    } catch {
      /* ignore */
    }
    return true;
  }, [storageKey]);
  return [best, submit];
}

export const INK = '#3b3340';

export function inkPath(ctx: CanvasRenderingContext2D, fill: string, width = 3) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (width <= 0) return;
  ctx.lineWidth = width;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, width = 3, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  inkPath(ctx, fill, width);
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, width = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  inkPath(ctx, fill, width);
}
