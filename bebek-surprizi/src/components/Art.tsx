/**
 * El çizimi hissi veren SVG'ler. Dış görsel dosyası yok → hızlı yükleme.
 * Renkler bilerek nötr: krem, şeftali, mint, bal sarısı.
 */
import { useId, type CSSProperties } from 'react';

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

export type BoxMood = 'calm' | 'curious' | 'excited';

const PADLOCK_X = [66, 98, 142, 174];

function Padlock({ x, state }: { x: number; state: 'locked' | 'next' | 'opening' }) {
  return (
    <g transform={`translate(${x} 116) scale(1.3) translate(${-x} -116)`}>
    <g className={`padlock pl-${state}`}>
      <path className="pl-shackle" d={`M${x - 6} 123 V116 a6 6 0 0 1 12 0 V123`} fill="none" stroke="#B98A2E" strokeWidth="3.6" strokeLinecap="round" />
      <rect x={x - 11} y={121} width="22" height="18" rx="5.5" fill="url(#mbGold)" stroke={INK} strokeWidth="2.6" />
      <rect x={x - 8} y={123.5} width="6" height="3" rx="1.5" fill="#FFF6CF" opacity=".8" />
      <circle cx={x} cy={129} r="2.4" fill={INK} />
      <rect x={x - 1} y={130} width="2" height="4.5" rx="1" fill={INK} />
    </g>
    </g>
  );
}

/**
 * Sihirli kutu: ön yüzünde 4 asma kilit asılı. Açılan kilit düşer, kapak aralığından ışık
 * sızar, arkada ışık hüzmeleri döner. open=true → kapak fırlar.
 */
export function MagicBox({
  light = 0,
  open = false,
  glow = '#FFE27A',
  openingLock,
  highlightNext = false,
  mood,
  className,
  style,
}: {
  light?: number; // açılan kilit sayısı (0..4)
  open?: boolean;
  glow?: string;
  openingLock?: number; // şu an açılış animasyonu oynayan kilit (1..4)
  highlightNext?: boolean; // sıradaki kilit nabız gibi parlasın
  mood?: BoxMood;
  className?: string;
  style?: CSSProperties;
}) {
  const uid = useId().replace(/:/g, '');
  const id = (n: string) => `${n}${uid}`;
  const l = Math.max(0, Math.min(4, light)) / 4;
  const face: BoxMood = mood ?? (open || light >= 4 ? 'excited' : light >= 2 ? 'curious' : 'calm');
  const sparkles = [
    [22, 70, 1],
    [214, 84, 0.8],
    [30, 196, 0.7],
    [210, 186, 0.9],
    [120, 22, 0.8],
    [190, 30, 0.6],
  ].slice(0, open ? 6 : Math.round(l * 4));

  return (
    <svg viewBox="0 0 240 240" className={className} style={{ overflow: 'visible', ...style }} aria-hidden="true">
      <defs>
        <radialGradient id={id('g')}>
          <stop offset="0" stopColor={glow} stopOpacity="0.95" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('body')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE0C2" />
          <stop offset="1" stopColor="#FFC59C" />
        </linearGradient>
        <linearGradient id={id('lid')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFCFA6" />
          <stop offset="1" stopColor="#FFAD7D" />
        </linearGradient>
        <linearGradient id="mbGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE896" />
          <stop offset="1" stopColor="#F2B13C" />
        </linearGradient>
        <linearGradient id={id('bow')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE680" />
          <stop offset="1" stopColor="#FFC93C" />
        </linearGradient>
        <pattern id={id('pat')} width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="2.2" fill="#FFFFFF" opacity=".75" />
          <path d="M18 14 l1.2 2.6 2.6 1.2 -2.6 1.2 -1.2 2.6 -1.2 -2.6 -2.6 -1.2 2.6 -1.2z" fill="#FFF3B0" opacity=".9" />
        </pattern>
      </defs>

      {/* parıltı ve dönen hüzmeler */}
      <circle cx="120" cy="120" r="118" fill={`url(#${id('g')})`} opacity={open ? 1 : 0.15 + l * 0.6} style={{ transition: 'opacity .8s' }} />
      <g className="mb-rays" opacity={open ? 0.9 : l * 0.55} style={{ transition: 'opacity .8s' }}>
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M120 112 L112 -10 L128 -10 Z" fill={glow} transform={`rotate(${i * 30} 120 112)`} opacity=".55" />
        ))}
      </g>
      {sparkles.map(([x, y, sc], i) => (
        <path
          key={i}
          className="mb-spark"
          style={{ animationDelay: `${i * 0.37}s`, transformOrigin: `${x}px ${y}px` }}
          d={`M${x} ${y - 9 * sc} Q${x + 1.5 * sc} ${y - 1.5 * sc} ${x + 9 * sc} ${y} Q${x + 1.5 * sc} ${y + 1.5 * sc} ${x} ${y + 9 * sc} Q${x - 1.5 * sc} ${y + 1.5 * sc} ${x - 9 * sc} ${y} Q${x - 1.5 * sc} ${y - 1.5 * sc} ${x} ${y - 9 * sc}Z`}
          fill="#FFE27A"
          stroke="#E9B53A"
          strokeWidth="1.2"
        />
      ))}

      <ellipse cx="120" cy="216" rx="78" ry="9" fill={INK} opacity="0.13" />
      <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        {/* gövde */}
        <rect x="48" y="118" width="144" height="92" rx="18" fill={`url(#${id('body')})`} />
        <rect x="50" y="120" width="140" height="88" rx="16" fill={`url(#${id('pat')})`} stroke="none" />
        <rect x="58" y="128" width="9" height="70" rx="4.5" fill="#FFFFFF" opacity=".4" stroke="none" />
        <path d="M60 204 h120" stroke="#E79E73" strokeWidth="3" opacity=".5" />
        {/* yüz */}
        {face === 'calm' && <path d="M96 170 q6 -6 12 0 M132 170 q6 -6 12 0" fill="none" strokeWidth="3.6" />}
        {face !== 'calm' && (
          <>
            <ellipse cx="102" cy="169" rx={face === 'excited' ? 5.5 : 4.5} ry={face === 'excited' ? 6.5 : 5} fill={INK} stroke="none" />
            <ellipse cx="138" cy="169" rx={face === 'excited' ? 5.5 : 4.5} ry={face === 'excited' ? 6.5 : 5} fill={INK} stroke="none" />
            <circle cx="104" cy="166.5" r="1.8" fill="#fff" stroke="none" />
            <circle cx="140" cy="166.5" r="1.8" fill="#fff" stroke="none" />
          </>
        )}
        {face === 'excited' ? (
          <ellipse cx="120" cy="186" rx="6" ry="7" fill="#C25B4A" strokeWidth="3" />
        ) : (
          <path d="M112 182 q8 8 16 0" fill="none" strokeWidth="3.6" />
        )}
        <ellipse cx="88" cy="182" rx="8" ry="5" fill="#FF9E80" stroke="none" opacity=".55" />
        <ellipse cx="152" cy="182" rx="8" ry="5" fill="#FF9E80" stroke="none" opacity=".55" />

        {/* açık kutunun ağzı / kapak aralığından sızan ışık */}
        {open && <rect x="54" y="112" width="132" height="14" rx="7" fill={glow} stroke="none" />}
        <rect x="56" y="114" width="128" height="7" rx="3.5" fill={glow} stroke="none" opacity={open ? 0 : l} style={{ transition: 'opacity .8s' }} />

        {/* kapak */}
        <g
          style={{
            transformOrigin: '120px 106px',
            transform: open ? 'translate(-4px,-64px) rotate(-14deg)' : 'none',
            transition: 'transform .7s cubic-bezier(.2,1.6,.4,1)',
          }}
        >
          <rect x="36" y="92" width="168" height="32" rx="12" fill={`url(#${id('lid')})`} />
          <rect x="44" y="97" width="150" height="5" rx="2.5" fill="#FFFFFF" opacity=".35" stroke="none" />
          <rect x="110" y="92" width="20" height="32" fill="#A6E0C8" />
          <path d="M120 92 C 96 50, 54 62, 76 88 C 88 99, 110 95, 120 92 Z" fill={`url(#${id('bow')})`} />
          <path d="M120 92 C 144 50, 186 62, 164 88 C 152 99, 130 95, 120 92 Z" fill={`url(#${id('bow')})`} />
          <path d="M88 82 q12 -8 24 4 M152 82 q-12 -8 -24 4" fill="none" strokeWidth="2.6" opacity=".6" />
          <path d="M112 96 l-10 22 l10 -4 l4 8z M128 96 l10 22 l-10 -4 l-4 8z" fill="#FFC93C" strokeWidth="3" />
          <circle cx="120" cy="90" r="10" fill="#FFC23C" />
          <circle cx="117" cy="87" r="3" fill="#FFF3B0" stroke="none" />
        </g>
        {/* asma kilitler */}
        {!open &&
          PADLOCK_X.map((x, i) => {
            const n = i + 1;
            if (n === openingLock) return <Padlock key={n} x={x} state="opening" />;
            if (n <= light) return null;
            return <Padlock key={n} x={x} state={highlightNext && n === light + 1 ? 'next' : 'locked'} />;
          })}

      </g>
    </svg>
  );
}

/** Patlama parçacıkları (CSS ile, kütüphanesiz). */
export function Burst({ colors, count = 12, distance = 70, className }: { colors: string[]; count?: number; distance?: number; className?: string }) {
  return (
    <span className={`burst ${className ?? ''}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i
          key={i}
          style={
            {
              '--a': `${(360 / count) * i + (i % 2) * 8}deg`,
              '--d': `${distance * (0.7 + (i % 3) * 0.18)}px`,
              background: colors[i % colors.length],
              borderRadius: i % 3 === 0 ? '50%' : '2px',
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

export function BalloonShape({ color, className }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 80 112" className={className} aria-hidden="true">
      <path d="M40 84 C 44 92, 34 98, 40 112" fill="none" stroke={INK} strokeWidth="1.8" opacity=".55" />
      <g className="bl-body">
        <path d="M40 4 C 62 4, 74 22, 74 40 C 74 62, 54 78, 40 80 C 26 78, 6 62, 6 40 C 6 22, 18 4, 40 4 Z" fill={color} stroke={INK} strokeWidth="2.8" />
        <path d="M34 80 L46 80 L42 86 L38 86 Z" fill={color} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <ellipse cx="26" cy="24" rx="7" ry="11" fill="#FFFFFF" opacity=".55" transform="rotate(-20 26 24)" />
        <circle cx="22" cy="42" r="2.5" fill="#FFFFFF" opacity=".5" />
      </g>
    </svg>
  );
}

/** Tüm ekranların arkasındaki hareketli manzara: gökyüzü, güneş, bulutlar, tepeler, köy. */
export function Scenery() {
  return (
    <div className="scenery" aria-hidden="true">
      <svg className="sun" viewBox="0 0 160 160">
        <g className="sun-rays">
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x="76" y="4" width="8" height="22" rx="4" fill="#FFD966" transform={`rotate(${i * 30} 80 80)`} />
          ))}
        </g>
        <circle cx="80" cy="80" r="42" fill="#FFE27A" stroke="#F2B13C" strokeWidth="4" />
        <path d="M64 78 q5 -5 10 0 M86 78 q5 -5 10 0 M70 92 q10 8 20 0" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
        <ellipse cx="60" cy="90" rx="6" ry="4" fill="#FFAE8A" opacity=".7" />
        <ellipse cx="100" cy="90" rx="6" ry="4" fill="#FFAE8A" opacity=".7" />
      </svg>
      {[0, 1, 2, 3].map((i) => (
        <Cloud key={i} className={`sky-cloud c${i}`} />
      ))}
      <svg className="bird" viewBox="0 0 40 20">
        <path d="M2 12 Q10 2 20 12 Q30 2 38 12" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" opacity=".55" />
      </svg>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} className={`sky-spark s${i}`} viewBox="0 0 20 20">
          <path d="M10 0 Q11.5 8.5 20 10 Q11.5 11.5 10 20 Q8.5 11.5 0 10 Q8.5 8.5 10 0Z" fill="#FFFFFF" />
        </svg>
      ))}
      <svg className="hills" viewBox="0 0 480 150" preserveAspectRatio="none">
        <path d="M0 90 Q80 40 170 78 T340 70 T480 64 V150 H0Z" fill="#D9F2E5" />
        <path d="M0 110 Q110 70 230 104 T480 96 V150 H0Z" fill="#BFE8D5" />
      </svg>
      <svg className="village" viewBox="0 0 480 150" preserveAspectRatio="xMidYMax meet">
        {/* ev 1 + baca dumanı + yuva */}
        <g stroke={INK} strokeWidth="2.4" strokeLinejoin="round">
          <rect x="62" y="80" width="38" height="28" rx="3" fill="#FFF6E6" />
          <path d="M56 82 L81 62 L106 82 Z" fill="#F7A987" />
          <rect x="88" y="62" width="8" height="12" fill="#E8D5BF" />
          <rect x="75" y="92" width="11" height="16" rx="2" fill="#E7BC8D" />
          <rect x="66" y="86" width="7" height="7" rx="1.5" fill="#FFE8A3" />
          <path d="M84 61 q8 -6 16 0" fill="#D9A877" />
        </g>
        <g className="smoke">
          <circle cx="92" cy="54" r="4" fill="#FFFFFF" />
          <circle cx="95" cy="46" r="5" fill="#FFFFFF" />
          <circle cx="91" cy="37" r="6" fill="#FFFFFF" />
        </g>
        {/* ev 2 */}
        <g stroke={INK} strokeWidth="2.4" strokeLinejoin="round">
          <rect x="356" y="74" width="44" height="30" rx="3" fill="#FFF6E6" />
          <path d="M350 76 L378 54 L406 76 Z" fill="#FFD27A" />
          <rect x="372" y="88" width="12" height="16" rx="2" fill="#9FDCC4" />
          <rect x="360" y="81" width="8" height="8" rx="1.5" fill="#FFE8A3" />
          <rect x="388" y="81" width="8" height="8" rx="1.5" fill="#FFE8A3" />
        </g>
        {/* ağaçlar ve çiçekler */}
        <g stroke={INK} strokeWidth="2.2">
          <rect x="196" y="88" width="6" height="18" fill="#C99A6B" />
          <circle cx="199" cy="80" r="15" fill="#8FD3B5" />
          <rect x="442" y="72" width="5" height="16" fill="#C99A6B" />
          <circle cx="444.5" cy="66" r="11" fill="#A8DEC4" />
          <rect x="22" y="96" width="5" height="14" fill="#C99A6B" />
          <circle cx="24.5" cy="90" r="10" fill="#A8DEC4" />
        </g>
        {[[140, 118], [258, 122], [300, 112], [430, 120], [40, 128]].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="3.6" fill={['#FFD966', '#FFFFFF', '#FFB38A'][i % 3]} />
            <circle cx={x} cy={y} r="1.4" fill="#F2A65A" />
          </g>
        ))}
      </svg>
    </div>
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
