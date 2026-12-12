/**
 * El çizimi hissi veren SVG'ler. Dış görsel dosyası yok → hızlı yükleme.
 * Renkler bilerek nötr: krem, şeftali, mint, bal sarısı.
 */
import type { CSSProperties } from 'react';

const INK = '#5B4636';

export function Stork({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 230 170" className={className} style={style} aria-hidden="true">
      <g stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        {/* bacaklar */}
        <path d="M78 84 L34 98 M84 88 L40 106" stroke="#F08A4B" strokeWidth="4" />
        {/* kuyruk */}
        <path d="M66 66 L40 60 L46 72 L38 80 L68 78 Z" fill="#3E3530" />
        {/* gövde */}
        <ellipse cx="104" cy="72" rx="44" ry="23" fill="#FFFFFF" />
        {/* boyun + baş */}
        <path d="M140 62 C 152 56, 156 44, 170 40" fill="none" strokeWidth="16" stroke={INK} />
        <path d="M140 62 C 152 56, 156 44, 170 40" fill="none" strokeWidth="10" stroke="#FFFFFF" />
        <circle cx="176" cy="40" r="13" fill="#FFFFFF" />
        <circle cx="180" cy="36" r="2.4" fill={INK} stroke="none" />
        <path d="M172 45 q4 3 8 1" fill="none" strokeWidth="2" />
        {/* gaga */}
        <path d="M187 38 L218 54 L186 47 Z" fill="#F7A24B" />
        {/* bohça */}
        <path d="M213 53 L206 80" fill="none" strokeWidth="2.5" />
        <path d="M196 82 q10 -10 20 0 q-4 6 -10 5 q-6 1 -10 -5z" fill="#FFE7B8" />
        <circle cx="206" cy="104" r="19" fill="#FFF3DC" />
        <path d="M190 98 q16 8 32 0 M189 108 q17 8 34 0" fill="none" stroke="#9FDCC4" strokeWidth="4" />
        <circle cx="206" cy="104" r="19" fill="none" />
        {/* kanat */}
        <g className="stork-wing">
          <path d="M92 60 C 84 26, 104 8, 128 4 C 124 22, 126 38, 118 60 Z" fill="#FFFFFF" />
          <path d="M128 4 C 124 14, 124 20, 124 28 L 110 18 C 114 10, 120 6, 128 4 Z" fill="#3E3530" />
          <path d="M100 52 q8 -14 20 -16 M98 40 q8 -12 22 -14" fill="none" strokeWidth="2" />
        </g>
      </g>
    </svg>
  );
}

export function MagicBox({
  light = 0,
  open = false,
  glow = '#FFE27A',
  className,
  style,
}: {
  light?: number; // 0..4 açılan kilit sayısı → sızan ışık
  open?: boolean;
  glow?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const l = Math.max(0, Math.min(4, light)) / 4;
  const rays = [-160, -135, -110, -90, -70, -45, -20];
  return (
    <svg viewBox="0 0 200 200" className={className} style={{ overflow: 'visible', ...style }} aria-hidden="true">
      <defs>
        <radialGradient id="mbGlow">
          <stop offset="0" stopColor={glow} stopOpacity="0.95" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="96" r="96" fill="url(#mbGlow)" opacity={open ? 1 : l * 0.75} style={{ transition: 'opacity .8s' }} />
      <g stroke={glow} strokeWidth="6" strokeLinecap="round" opacity={open ? 1 : l} style={{ transition: 'opacity .8s' }}>
        {rays.map((a) => {
          const r = (a * Math.PI) / 180;
          const len = open ? 92 : 40 + l * 40;
          return (
            <line key={a} x1={100 + Math.cos(r) * 34} y1={92 + Math.sin(r) * 34} x2={100 + Math.cos(r) * len} y2={92 + Math.sin(r) * len} />
          );
        })}
      </g>
      <ellipse cx="100" cy="184" rx="64" ry="8" fill={INK} opacity="0.12" />
      <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        {/* gövde */}
        <rect x="40" y="96" width="120" height="82" rx="14" fill="#FFCFA8" />
        <circle cx="58" cy="166" r="3" fill="#FFF3DC" stroke="none" />
        <circle cx="146" cy="112" r="3.5" fill="#FFF3DC" stroke="none" />
        <circle cx="142" cy="164" r="2.5" fill="#FFF3DC" stroke="none" />
        <circle cx="56" cy="114" r="2.5" fill="#FFF3DC" stroke="none" />
        {/* yüz */}
        <path d="M76 132 q6 -6 12 0 M112 132 q6 -6 12 0" fill="none" strokeWidth="3.5" />
        <path d="M92 146 q8 7 16 0" fill="none" strokeWidth="3.5" />
        <ellipse cx="72" cy="146" rx="7" ry="4.5" fill="#FFAE8A" stroke="none" opacity=".8" />
        <ellipse cx="128" cy="146" rx="7" ry="4.5" fill="#FFAE8A" stroke="none" opacity=".8" />
        {/* açık kutunun ağzı: içeriden ışık */}
        {open && <rect x="46" y="90" width="108" height="14" rx="7" fill={glow} stroke="none" />}
        {/* kapak aralığından sızan ışık */}
        <rect x="46" y="91" width="108" height="7" rx="3.5" fill={glow} stroke="none" opacity={open ? 0 : l} style={{ transition: 'opacity .8s' }} />
        {/* kapak */}
        <g
          style={{
            transformOrigin: '100px 84px',
            transform: open ? 'translate(-4px,-52px) rotate(-14deg)' : 'none',
            transition: 'transform .7s cubic-bezier(.2,1.6,.4,1)',
          }}
        >
          <rect x="30" y="70" width="140" height="28" rx="11" fill="#FFB98A" />
          <rect x="90" y="70" width="20" height="28" fill="#9FDCC4" />
          <path d="M100 70 C 80 36, 46 48, 64 68 C 74 77, 92 73, 100 70 Z" fill="#FFD966" />
          <path d="M100 70 C 120 36, 154 48, 136 68 C 126 77, 108 73, 100 70 Z" fill="#FFD966" />
          <path d="M74 62 q10 -6 18 2 M126 62 q-10 -6 -18 2" fill="none" strokeWidth="2.5" />
          <circle cx="100" cy="68" r="9" fill="#FFC23C" />
        </g>
      </g>
    </svg>
  );
}

export function LockIcon({ open, size = 28 }: { open: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <path
        d={open ? 'M10 15 V10 a6 6 0 0 1 11.5 -2.4' : 'M10 15 V10 a6 6 0 0 1 12 0 V15'}
        fill="none"
        stroke={open ? '#C9892B' : '#B9A794'}
        strokeWidth="3.2"
        strokeLinecap="round"
        style={{ transition: 'all .4s' }}
      />
      <rect x="6" y="14" width="20" height="15" rx="4.5" fill={open ? '#FFC94D' : '#E9DFD2'} stroke={open ? '#C9892B' : '#B9A794'} strokeWidth="2.4" />
      <circle cx="16" cy="21" r="2.2" fill={open ? '#C9892B' : '#B9A794'} />
    </svg>
  );
}

export function Cloud({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 120 64" className={className} style={style} aria-hidden="true">
      <path
        d="M24 56 a18 18 0 0 1 2 -36 a24 24 0 0 1 44 -6 a20 20 0 0 1 30 18 a12 12 0 0 1 -4 24 z"
        fill="#FFFFFF"
        stroke="#E8DCCB"
        strokeWidth="3"
      />
    </svg>
  );
}

/* ─────────────────── Hafıza kartları: bebek eşyaları ─────────────────── */
const S = { stroke: INK, strokeWidth: 2.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const BABY_ITEMS: { id: string; label: string; svg: JSX.Element }[] = [
  {
    id: 'biberon',
    label: 'Biberon',
    svg: (
      <g {...S}>
        <path d="M28 12 q4 -9 8 0 v4 h-8 z" fill="#F7C873" />
        <rect x="23" y="15" width="18" height="7" rx="2.5" fill="#9FDCC4" />
        <rect x="21" y="22" width="22" height="36" rx="8" fill="#FFFDF7" />
        <path d="M23 36 h18 v14 a6 6 0 0 1 -6 6 h-6 a6 6 0 0 1 -6 -6 z" fill="#FFE9B8" stroke="none" />
        <rect x="21" y="22" width="22" height="36" rx="8" fill="none" />
        <path d="M27 29 h5 M27 34 h4 M27 39 h5" />
      </g>
    ),
  },
  {
    id: 'emzik',
    label: 'Emzik',
    svg: (
      <g {...S}>
        <ellipse cx="32" cy="17" rx="7" ry="9" fill="#FFE3A3" />
        <path d="M12 30 q20 -12 40 0 q2 9 -7 11 h-26 q-9 -2 -7 -11 z" fill="#9FDCC4" />
        <circle cx="32" cy="34" r="4.5" fill="#FFFDF7" />
        <circle cx="32" cy="50" r="9" fill="none" stroke="#F2A65A" strokeWidth="5" />
      </g>
    ),
  },
  {
    id: 'cingirak',
    label: 'Çıngırak',
    svg: (
      <g {...S}>
        <rect x="29" y="34" width="6" height="18" rx="3" fill="#F7C873" />
        <circle cx="32" cy="22" r="14" fill="#FFCFA8" />
        <circle cx="26" cy="18" r="2.4" fill="#FFFDF7" stroke="none" />
        <circle cx="37" cy="25" r="2.4" fill="#FFFDF7" stroke="none" />
        <circle cx="30" cy="28" r="1.8" fill="#FFFDF7" stroke="none" />
        <circle cx="32" cy="55" r="5.5" fill="#9FDCC4" />
        <path d="M14 12 l-4 -4 M50 12 l4 -4 M12 24 h-5" strokeWidth="2" />
      </g>
    ),
  },
  {
    id: 'ayicik',
    label: 'Ayıcık',
    svg: (
      <g {...S}>
        <circle cx="18" cy="16" r="7" fill="#D9A877" />
        <circle cx="46" cy="16" r="7" fill="#D9A877" />
        <circle cx="32" cy="30" r="18" fill="#E7BC8D" />
        <ellipse cx="32" cy="37" rx="8" ry="6" fill="#FFF0D8" />
        <circle cx="25" cy="27" r="2.2" fill={INK} stroke="none" />
        <circle cx="39" cy="27" r="2.2" fill={INK} stroke="none" />
        <path d="M30 34 h4 l-2 2.5 z" fill={INK} />
        <path d="M30 39 q2 2 4 0" fill="none" strokeWidth="2" />
        <path d="M22 50 q10 8 20 0" fill="none" stroke="#9FDCC4" strokeWidth="4" />
      </g>
    ),
  },
  {
    id: 'patik',
    label: 'Patik',
    svg: (
      <g {...S}>
        <path d="M20 16 h18 v20 q14 2 16 13 q1 8 -8 8 h-22 q-6 0 -6 -6 z" fill="#9FDCC4" />
        <rect x="18" y="10" width="22" height="9" rx="4" fill="#FFE3A3" />
        <path d="M20 50 h34" strokeWidth="2" />
        <circle cx="32" cy="32" r="3" fill="#FFFDF7" />
        <path d="M27 28 q5 -4 10 0" fill="none" strokeWidth="2" />
      </g>
    ),
  },
  {
    id: 'ordek',
    label: 'Ördek',
    svg: (
      <g {...S}>
        <path d="M8 40 q2 18 26 18 q22 0 22 -18 q-8 2 -14 -4 q-10 2 -16 -2 q-10 2 -18 6 z" fill="#FFD966" />
        <circle cx="24" cy="24" r="12" fill="#FFD966" />
        <path d="M34 24 q8 -2 12 2 q-4 5 -12 3 z" fill="#F2A65A" />
        <circle cx="26" cy="21" r="2.2" fill={INK} stroke="none" />
        <path d="M28 44 q8 6 16 -2" fill="none" strokeWidth="2.2" />
      </g>
    ),
  },
];

export function BabyIcon({ id }: { id: string }) {
  const item = BABY_ITEMS.find((b) => b.id === id);
  return (
    <svg viewBox="0 0 64 64" className="baby-icon" role="img" aria-label={item?.label}>
      {item?.svg}
    </svg>
  );
}
