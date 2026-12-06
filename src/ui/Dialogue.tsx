import { useCallback, useEffect, useRef, useState } from 'react';

const CHARS_PER_SEC = 45;

/**
 * An old-school RPG text box: the words type themselves out, a tap (or Enter/Space) shows the
 * rest at once, the next tap turns the page, and after the last page the box closes.
 * Taps anywhere over the room count, so nothing in the room can be grabbed while it is open.
 */
export function Dialogue({ name, pages, onClose }: { name: string; pages: string[]; onClose: () => void }) {
  const [page, setPage] = useState(0);
  const [shown, setShown] = useState(0);
  const text = pages[page] ?? '';
  const done = shown >= text.length;
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (done) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setShown(text.length);
      return;
    }
    const t0 = performance.now();
    const from = shown;
    let raf = 0;
    const tick = () => {
      const n = Math.min(text.length, from + Math.floor(((performance.now() - t0) / 1000) * CHARS_PER_SEC));
      setShown(n);
      if (n < text.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Restart only when the page changes; `shown` is read once as the starting point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, text]);

  const next = useCallback(() => {
    if (!done) return setShown(text.length);
    if (page + 1 < pages.length) {
      setShown(0);
      setPage(page + 1);
    } else onClose();
  }, [done, text.length, page, pages.length, onClose]);

  useEffect(() => {
    box.current?.focus();
  }, []);

  return (
    <div
      className="talk-layer"
      onPointerDown={(e) => {
        e.preventDefault();
        next();
      }}
    >
      <div
        ref={box}
        className="talk-box"
        role="dialog"
        aria-label={`${name} says`}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            next();
          } else if (e.key === 'Escape') onClose();
        }}
      >
        <p className="talk-name">{name}</p>
        {/* Screen readers get the whole page at once; the typing is for the eyes. */}
        <p className="talk-sr" aria-live="polite">
          {text}
        </p>
        <p className="talk-text" aria-hidden>
          {/* The whole line holds its space so the box doesn't grow as the words appear. */}
          <span>{text.slice(0, shown)}</span>
          <span className="talk-unsaid">{text.slice(shown)}</span>
        </p>
        {done && (
          <span className="talk-more" aria-hidden>
            {page + 1 < pages.length ? '▼' : '■'}
          </span>
        )}
      </div>
    </div>
  );
}
