import type { KeyboardEvent, ReactNode } from 'react';
import type { RoomId } from '../game/rooms';

const INK = '#3b3340';

/* ---------- House ---------- */

interface RoomCell {
  id: RoomId;
  x: number;
  y: number;
  label: string;
}

const CELLS: RoomCell[] = [
  { id: 'bedroom', x: 92, y: 128, label: 'Bedroom' },
  { id: 'living', x: 206, y: 128, label: 'Living room' },
  { id: 'kitchen', x: 92, y: 226, label: 'Kitchen' },
  { id: 'entry', x: 206, y: 226, label: 'Entry' },
];
const CW = 112;
const CH = 96;

function RoomInterior({ id }: { id: RoomId }) {
  switch (id) {
    case 'bedroom':
      return (
        <g>
          <rect width={CW} height={CH} fill="#fff0e1" />
          <rect y={CH - 14} width={CW} height={14} fill="#ecd1a8" />
          <rect x={44} y={18} width={30} height={26} rx={3} fill="#bfe6ff" stroke="#fff" strokeWidth={3} />
          <rect x={8} y={56} width={46} height={26} rx={6} fill="#e3c196" stroke={INK} strokeWidth={2} />
          <rect x={10} y={52} width={42} height={14} rx={6} fill="#9fd0f2" stroke={INK} strokeWidth={2} />
          <rect x={12} y={46} width={14} height={9} rx={4} fill="#fffaf2" stroke={INK} strokeWidth={1.5} />
          <rect x={80} y={54} width={26} height={28} rx={4} fill="#f4a76b" stroke={INK} strokeWidth={2} />
          {[12, 26, 40, 56, 70, 86, 100].map((x, i) => (
            <circle key={x} cx={x} cy={10 + (i % 2) * 3} r={2.6} fill={['#ff5d5d', '#ffd35c', '#5fe08a', '#5fb8ff'][i % 4]} />
          ))}
          <path d="M86 26l2 5 5 .5-4 3 1.5 5-4.5-3-4.5 3 1.5-5-4-3 5-.5z" fill="#e6ffcf" />
        </g>
      );
    case 'living':
      return (
        <g>
          <rect width={CW} height={CH} fill="#f8eedc" />
          <rect y={CH - 14} width={CW} height={14} fill="#d9d79a" />
          <rect x={62} y={14} width={40} height={40} rx={2} fill="#fffaf0" stroke="#b98a5c" strokeWidth={3} />
          <path d="M82 14v40M62 34h40" stroke="#b98a5c" strokeWidth={2} />
          <rect x={8} y={50} width={52} height={32} rx={8} fill="#7bb8a6" stroke={INK} strokeWidth={2} />
          <rect x={14} y={58} width={16} height={10} rx={4} fill="#ffd166" stroke={INK} strokeWidth={1.5} />
          <rect x={64} y={70} width={40} height={6} rx={3} fill="#c99a6b" stroke={INK} strokeWidth={2} />
          <circle cx={76} cy={66} r={4} fill="#5c9e8f" stroke={INK} strokeWidth={1.5} />
        </g>
      );
    case 'kitchen':
      return (
        <g>
          <rect width={CW} height={CH} fill="#eef8f1" />
          <rect y={CH - 14} width={CW} height={14} fill="#f4ede0" />
          <rect x={6} y={56} width={64} height={26} rx={3} fill="#fdfaf3" stroke={INK} strokeWidth={2} />
          <rect x={6} y={52} width={64} height={6} rx={2} fill="#e9c79f" stroke={INK} strokeWidth={2} />
          <rect x={10} y={16} width={56} height={18} rx={3} fill="#9fd4c0" stroke={INK} strokeWidth={2} />
          <rect x={78} y={24} width={26} height={58} rx={6} fill="#fdfdfb" stroke={INK} strokeWidth={2} />
          <path d="M78 46h26" stroke={INK} strokeWidth={1.5} />
          <circle cx={24} cy={48} r={5} fill="#e2553f" stroke={INK} strokeWidth={1.5} />
        </g>
      );
    case 'entry':
      return (
        <g>
          <rect width={CW} height={CH} fill="#fdf3e3" />
          <rect y={CH - 14} width={CW} height={14} fill="#d8d2c8" />
          <rect x={40} y={16} width={32} height={66} rx={4} fill="#e98a5a" stroke={INK} strokeWidth={2} />
          <rect x={47} y={24} width={18} height={14} rx={2} fill="#bfe6ff" />
          <circle cx={66} cy={52} r={2.5} fill="#ffd35c" />
          <rect x={6} y={46} width={26} height={36} rx={3} fill="#c99a6b" stroke={INK} strokeWidth={2} />
          <path d="M6 58h26M6 70h26" stroke={INK} strokeWidth={1.5} />
          <path d="M92 82V26M84 32h16" stroke="#9b6d47" strokeWidth={3} strokeLinecap="round" />
          <rect x={84} y={34} width={10} height={20} rx={4} fill="#d9534f" stroke={INK} strokeWidth={1.5} />
        </g>
      );
  }
}

export interface HouseProgress {
  done: number;
  total: number;
}

interface HouseArtProps {
  rooms?: Record<RoomId, HouseProgress>;
  onRoom?: (id: RoomId) => void;
  className?: string;
}

/** The one house cutaway: decorative on Home, tappable on the House screen. */
export function HouseArt({ rooms, onRoom, className }: HouseArtProps) {
  const key = (id: RoomId) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onRoom?.(id);
    }
  };
  return (
    <svg className={className} viewBox="0 0 410 360" role={onRoom ? 'group' : 'img'} aria-label="The house">
      <ellipse cx="205" cy="336" rx="200" ry="26" fill="#a8d88f" />
      <ellipse cx="205" cy="330" rx="170" ry="16" fill="#bfe3a6" />
      {/* Tree with dappled light */}
      <rect x="20" y="210" width="14" height="118" rx="6" fill="#9b6d47" />
      <circle cx="28" cy="190" r="38" fill="#7cc576" />
      <circle cx="54" cy="214" r="26" fill="#8fd17e" />
      <circle cx="8" cy="220" r="22" fill="#6db766" />
      {[[16, 176], [40, 196], [26, 214], [52, 208]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill="#fff4b0" opacity="0.8" />
      ))}
      {/* House body */}
      <rect x="80" y="116" width="250" height="218" rx="10" fill="#f2ddbf" stroke={INK} strokeWidth="3" />
      {/* Roof */}
      <path d="M58 122 Q205 34 352 122 Q330 118 318 108 L205 54 L92 108 Q80 118 58 122Z" fill="#5b6b8f" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M100 104 L205 56 L310 104" fill="none" stroke="#7d8db0" strokeWidth="5" strokeLinecap="round" />
      <rect x="276" y="62" width="20" height="38" rx="3" fill="#c0563f" stroke={INK} strokeWidth="3" />
      <rect x="80" y="220" width="250" height="8" fill="#d8b893" />
      {CELLS.map((c) => {
        const p = rooms?.[c.id];
        const done = p && p.done >= p.total;
        return (
          <g
            key={c.id}
            transform={`translate(${c.x} ${c.y})`}
            className={onRoom ? 'house-room' : undefined}
            role={onRoom ? 'button' : undefined}
            tabIndex={onRoom ? 0 : undefined}
            aria-label={onRoom ? `${c.label}${p ? `, ${p.done} of ${p.total} put back` : ''}` : undefined}
            onClick={onRoom ? () => onRoom(c.id) : undefined}
            onKeyDown={onRoom ? key(c.id) : undefined}
          >
            <clipPath id={`clip-${c.id}`}>
              <rect width={CW} height={CH} rx="6" />
            </clipPath>
            <g clipPath={`url(#clip-${c.id})`}>
              <RoomInterior id={c.id} />
            </g>
            <rect className="house-room-frame" width={CW} height={CH} rx="6" fill="none" stroke={INK} strokeWidth="3" />
            {p && (
              <g transform={`translate(${CW / 2} ${CH - 4})`} pointerEvents="none">
                <rect x="-53" y="-17" width="106" height="20" rx="10" fill={done ? '#3f9e5a' : '#fffaf2'} stroke={INK} strokeWidth="2" />
                <text y="-3" textAnchor="middle" className="house-room-label" fill={done ? '#fff' : INK}>
                  {done ? `${c.label} ✓` : `${c.label} ${p.done}/${p.total}`}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Tatsu ---------- */

export function TatsuArt({ mood = 'happy', className }: { mood?: 'happy' | 'cheer' | 'wow'; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 160 160" aria-label="Tatsu the dragon" role="img">
      <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M118 112 Q150 108 146 82 Q140 98 120 96Z" fill="#6fcf97" />
        <path d="M44 70 L30 52 L52 60Z M60 52 L56 32 L72 48Z M88 50 L98 32 L102 52Z" fill="#ffd35c" />
        <ellipse cx="80" cy="112" rx="42" ry="34" fill="#7ed9a6" />
        <ellipse cx="80" cy="120" rx="26" ry="20" fill="#fff3c4" />
        <path d="M44 96 Q22 84 30 66 Q42 82 54 84Z" fill="#a7e8c4" />
        <path d="M116 96 Q138 84 130 66 Q118 82 106 84Z" fill="#a7e8c4" />
        <circle cx="80" cy="74" r="38" fill="#7ed9a6" />
        <path d="M60 44 Q56 30 64 24 Q66 36 70 40Z M100 44 Q104 30 96 24 Q94 36 90 40Z" fill="#fff3c4" />
        <ellipse cx="80" cy="90" rx="20" ry="13" fill="#a7e8c4" />
        <ellipse cx="62" cy="146" rx="12" ry="7" fill="#7ed9a6" />
        <ellipse cx="98" cy="146" rx="12" ry="7" fill="#7ed9a6" />
      </g>
      <circle cx="72" cy="88" r="2.4" fill={INK} />
      <circle cx="88" cy="88" r="2.4" fill={INK} />
      {mood === 'wow' ? (
        <ellipse cx="80" cy="99" rx="5" ry="6" fill="#e8574c" stroke={INK} strokeWidth="3" />
      ) : (
        <path d="M72 97 Q80 104 88 97" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      )}
      {mood === 'cheer' ? (
        <g stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M54 68 Q60 62 66 68" />
          <path d="M94 68 Q100 62 106 68" />
        </g>
      ) : (
        <g>
          <ellipse cx="60" cy="68" rx="9" ry="11" fill={INK} />
          <ellipse cx="100" cy="68" rx="9" ry="11" fill={INK} />
          <circle cx="63" cy="64" r="3.6" fill="#fff" />
          <circle cx="103" cy="64" r="3.6" fill="#fff" />
          <circle cx="57" cy="72" r="1.6" fill="#fff" />
          <circle cx="97" cy="72" r="1.6" fill="#fff" />
        </g>
      )}
      <ellipse cx="48" cy="84" rx="7" ry="4.5" fill="#ff9db0" opacity="0.8" />
      <ellipse cx="112" cy="84" rx="7" ry="4.5" fill="#ff9db0" opacity="0.8" />
    </svg>
  );
}

/* ---------- Koro (and friends) ---------- */

export function PuppyArt({
  className,
  coat = '#f29a4a',
  cream = '#fff1dc',
  ear = '#e27d2f',
  collar = '#e2553f',
}: {
  className?: string;
  coat?: string;
  cream?: string;
  ear?: string;
  collar?: string;
}) {
  return (
    <svg className={className} viewBox="0 0 160 160" role="img" aria-label="A puppy">
      <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M118 104 Q146 96 136 72 Q128 86 120 84 Q132 92 112 96Z" fill={coat} />
        <ellipse cx="80" cy="114" rx="36" ry="28" fill={coat} />
        <ellipse cx="80" cy="122" rx="20" ry="16" fill={cream} />
        <ellipse cx="56" cy="142" rx="10" ry="7" fill={cream} />
        <ellipse cx="72" cy="146" rx="10" ry="7" fill={cream} />
        <ellipse cx="90" cy="146" rx="10" ry="7" fill={cream} />
        <ellipse cx="106" cy="142" rx="10" ry="7" fill={cream} />
        <path d="M46 58 L42 22 L70 42Z" fill={coat} />
        <path d="M114 58 L118 22 L90 42Z" fill={coat} />
        <path d="M50 50 L48 32 L62 42Z" fill={ear} strokeWidth="0" />
        <path d="M110 50 L112 32 L98 42Z" fill={ear} strokeWidth="0" />
        <circle cx="80" cy="70" r="38" fill={coat} />
        <path d="M50 82 Q52 104 80 106 Q108 104 110 82 Q96 74 80 82 Q64 74 50 82Z" fill={cream} />
        <path d="M58 100 Q80 112 102 100" fill="none" stroke={collar} strokeWidth="0" />
      </g>
      <rect x="56" y="102" width="48" height="8" rx="4" fill={collar} stroke={INK} strokeWidth="3" />
      <circle cx="80" cy="112" r="4.5" fill="#ffd35c" stroke={INK} strokeWidth="2.5" />
      <ellipse cx="63" cy="66" rx="7.5" ry="9" fill={INK} />
      <ellipse cx="97" cy="66" rx="7.5" ry="9" fill={INK} />
      <circle cx="65.5" cy="62.5" r="3" fill="#fff" />
      <circle cx="99.5" cy="62.5" r="3" fill="#fff" />
      <circle cx="61" cy="70" r="1.4" fill="#fff" />
      <circle cx="95" cy="70" r="1.4" fill="#fff" />
      <ellipse cx="80" cy="82" rx="6" ry="4.5" fill={INK} />
      <path d="M73 89 Q80 95 87 89" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="51" cy="82" rx="6" ry="4" fill="#ff9db0" opacity="0.85" />
      <ellipse cx="109" cy="82" rx="6" ry="4" fill="#ff9db0" opacity="0.85" />
    </svg>
  );
}

export function KoroArt({ className }: { className?: string }) {
  return <PuppyArt className={className} />;
}

/* ---------- Dress card art ---------- */

export function DressArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 160 160" role="img" aria-label="A decorated bedroom">
      <rect x="10" y="20" width="140" height="120" rx="14" fill="#ffe9f2" stroke={INK} strokeWidth="4" />
      <path d="M80 20 V140" stroke="#dfe8ff" strokeWidth="0" />
      <path d="M80 24 H146 V136 H80Z" fill="#5a6fc0" />
      {[[100, 44], [124, 60], [134, 36], [108, 76]].map(([x, y]) => (
        <path key={`${x}${y}`} d={`M${x} ${y - 6}l2 4 4.5.5-3.4 3 1 4.5-4.1-2.4-4.1 2.4 1-4.5-3.4-3 4.5-.5z`} fill="#e6ffcf" />
      ))}
      <circle cx="122" cy="98" r="10" fill="#ffb85c" stroke={INK} strokeWidth="3" />
      <path d="M26 46 L34 34 L42 44 L50 32 L58 44 L66 34 L72 46Z" fill="#ffd35c" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="22" y="96" width="116" height="30" rx="8" fill="#e3c196" stroke={INK} strokeWidth="4" />
      <rect x="26" y="88" width="54" height="16" rx="7" fill="#ffb6d0" stroke={INK} strokeWidth="3" />
      <rect x="80" y="88" width="54" height="16" rx="7" fill="#5fbde8" stroke={INK} strokeWidth="3" />
      {[30, 50, 70, 90, 110, 130].map((x, i) => (
        <circle key={x} cx={x} cy={i % 2 ? 66 : 62} r="4" fill={['#ff5d5d', '#ffd35c', '#5fe08a', '#5fb8ff', '#ff8ad8', '#ffd35c'][i]} stroke={INK} strokeWidth="2" />
      ))}
    </svg>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}
