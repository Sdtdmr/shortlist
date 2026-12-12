import { useEffect, useMemo, useRef, useState } from 'react';
import { BABY_ITEMS, BabyIcon, Burst } from '../../components/Art';
import { sfx } from '../../lib/sound';

interface Props {
  easy: boolean; // 3 başarısızlıktan sonra: +30 sn ve başta kısa bir bakış
  onWin: () => void;
  onFail: () => void;
}

function shuffled<T>(a: T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

export function MemoryGame({ easy, onWin, onFail }: Props) {
  const total = easy ? 90 : 60;
  const cards = useMemo(() => shuffled(BABY_ITEMS.flatMap((b) => [b.id, b.id])), []);
  const [up, setUp] = useState<number[]>([]);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [peek, setPeek] = useState(easy);
  const [left, setLeft] = useState(total);
  const busy = useRef(false);
  const finished = useRef(false);
  const startAt = useRef(0);

  useEffect(() => {
    let peekTimer: number | undefined;
    if (easy) peekTimer = window.setTimeout(() => setPeek(false), 2200);
    startAt.current = performance.now() + (easy ? 2200 : 0);
    const iv = window.setInterval(() => {
      const elapsed = Math.max(0, (performance.now() - startAt.current) / 1000);
      const l = Math.max(0, total - elapsed);
      setLeft(l);
      if (l <= 0 && !finished.current) {
        finished.current = true;
        window.clearInterval(iv);
        sfx.fail();
        onFail();
      }
    }, 250);
    return () => {
      window.clearInterval(iv);
      window.clearTimeout(peekTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flip = (i: number) => {
    if (peek || busy.current || finished.current || done.has(i) || up.includes(i)) return;
    sfx.flip();
    const next = [...up, i];
    setUp(next);
    if (next.length < 2) return;
    busy.current = true;
    const [a, b] = next;
    if (cards[a] === cards[b]) {
      window.setTimeout(() => {
        sfx.match();
        const d = new Set(done);
        d.add(a);
        d.add(b);
        setDone(d);
        setUp([]);
        busy.current = false;
        if (d.size === cards.length && !finished.current) {
          finished.current = true;
          window.setTimeout(onWin, 500);
        }
      }, 260);
    } else {
      window.setTimeout(() => {
        setUp([]);
        busy.current = false;
      }, 750);
    }
  };

  const pct = (left / total) * 100;
  return (
    <div>
      <div className="row" style={{ alignItems: 'center', marginBottom: 8 }}>
        <span className="small" style={{ flex: 'none' }}>⏱️ {Math.ceil(left)} sn</span>
        <div className={`timer${left < 12 ? ' low' : ''}`} style={{ flex: 1 }}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <span className="small" style={{ flex: 'none' }}>{done.size / 2}/6</span>
      </div>
      {peek && <p className="small muted center" style={{ textAlign: 'center' }}>👀 İyi bak, kartlar birazdan kapanacak!</p>}
      <div className="mem-grid">
        {cards.map((id, i) => {
          const isUp = peek || up.includes(i);
          return (
            <button
              key={i}
              type="button"
              className={`mem-card${isUp ? ' up' : ''}${done.has(i) ? ' done' : ''}`}
              onClick={() => flip(i)}
              aria-label={isUp || done.has(i) ? BABY_ITEMS.find((b) => b.id === id)?.label : `Kart ${i + 1}`}
              data-card={id}
            >
              <span className="mem-inner">
                <span className="mem-face mem-back">
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M10 1 Q11.8 8.2 19 10 Q11.8 11.8 10 19 Q8.2 11.8 1 10 Q8.2 8.2 10 1Z" fill="#FFFFFF" stroke="#E9B53A" strokeWidth="1" />
                  </svg>
                </span>
                <span className="mem-face mem-front">
                  <BabyIcon id={id} />
                </span>
                {done.has(i) && <Burst colors={['#FFE27A', '#9FDCC4', '#FFFFFF']} count={8} distance={48} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
