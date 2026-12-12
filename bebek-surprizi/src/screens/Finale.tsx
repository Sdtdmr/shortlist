/**
 * Büyük açılış. Pembe ve mavi versiyonlar AYNI bileşen ve AYNI koddur;
 * yalnızca sunucudan gelen tek harfe ('K' / 'E') göre renk teması seçilir.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MagicBox } from '../components/Art';
import { ErrorBox, Spinner, TopBar } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { celebrate } from '../lib/celebrate';
import { reducedMotion, vibrate } from '../lib/motion';
import { sfx } from '../lib/sound';
import type { Gender, RevealResponse } from '../lib/types';
import { NO_SERVER, STATIC_BUILD } from '../lib/env';

type ThemeKey = Gender | 'N';
const THEMES: Record<ThemeKey, { a: string; b: string; glow: string; colors: string[]; title: string }> = {
  K: {
    a: '#FFD1E4',
    b: '#FF85B8',
    glow: '#FFC2DC',
    colors: ['#FF7EB6', '#FFB3D1', '#FF4F98', '#FFE0EE', '#FFFFFF', '#FFD966'],
    title: 'BİR KIZ BEBEK GELİYOR! 💗',
  },
  E: {
    a: '#CFE6FF',
    b: '#5AA9FF',
    glow: '#BFE0FF',
    colors: ['#5AA9FF', '#A9D3FF', '#2F86F0', '#DDEEFF', '#FFFFFF', '#FFD966'],
    title: 'BİR ERKEK BEBEK GELİYOR! 💙',
  },
  N: {
    a: '#FFF1C4',
    b: '#C9EEDD',
    glow: '#FFE27A',
    colors: ['#FFD966', '#BFE8D5', '#FFD3B5', '#FFFFFF', '#F2B13C'],
    title: 'Burada bebeğinizin cinsiyeti açıklanacak 🎉',
  },
};

type Phase = 'loading' | 'error' | 'wait' | 'shake' | 'count' | 'pause' | 'hold' | 'boom';

interface Props {
  token: string;
  demo: boolean;
  seen: boolean; // daha önce açılışı izledi mi (tekrar gelen misafir)
  onSeen: () => void;
  onDemoRestart?: () => void;
  previewSetupLink?: boolean;
}

const GUESS_LABEL: Record<Gender, string> = { K: 'Kız', E: 'Erkek' };

function shareUrl() {
  // GitHub Pages sürümünde oyun linki ayarları (#k=...) taşır: tam adres paylaşılır.
  const link = STATIC_BUILD ? window.location.href : `${window.location.origin}/`;
  const msg = `Leylek sihirli kutuyu getirdi, ben açtım! 🎁 Sıra sende: bebeğin cinsiyetini öğrenmek için oyunu bitir 👉 ${link}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function Finale({ token, demo, seen, onSeen, onDemoRestart, previewSetupLink }: Props) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [data, setData] = useState<RevealResponse | null>(null);
  const [error, setError] = useState('');
  const [count, setCount] = useState(3);
  const [hold, setHold] = useState(0);
  const [theme, setTheme] = useState<ThemeKey>('N');
  const [details, setDetails] = useState(false);
  const [demoLabel, setDemoLabel] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [flashKey, setFlashKey] = useState(0);

  const boxRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<HTMLCanvasElement>(null);
  const shakeAmt = useRef(0);
  const holding = useRef(false);
  const stopFx = useRef<() => void>(() => undefined);
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  // ── tema: arka plan renkleri ──
  useEffect(() => {
    const t = THEMES[theme];
    const root = document.documentElement.style;
    root.setProperty('--reveal-a', t.a);
    root.setProperty('--reveal-b', t.b);
  }, [theme]);

  // ── temizlik ──
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      stopFx.current();
    },
    [],
  );

  // ── kutuyu sallayan döngü (CSS değişkeni yerine doğrudan transform: düşük donanımda akıcı) ──
  useEffect(() => {
    if (reducedMotion()) return;
    let raf = 0;
    const loop = (t: number) => {
      const el = boxRef.current;
      const a = shakeAmt.current;
      if (el) {
        if (a > 0.01) {
          const x = Math.sin(t / 28) * a * 7 + (Math.random() - 0.5) * a * 4;
          const r = Math.sin(t / 41) * a * 6;
          el.style.transform = `translateX(${x.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${1 + a * 0.06})`;
        } else el.style.transform = '';
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const boom = useCallback(
    (key: ThemeKey, opts: { quiet?: boolean } = {}) => {
      shakeAmt.current = 0;
      setTheme(key);
      setPhase('boom');
      if (!opts.quiet) {
        setFlashKey((k) => k + 1);
        vibrate([120, 60, 220]);
        sfx.fanfare();
      }
      stopFx.current();
      if (fxRef.current)
        stopFx.current = celebrate(fxRef.current, THEMES[key].colors, {
          duration: opts.quiet ? 4000 : 7500,
          hearts: key !== 'N',
          fireworks: !opts.quiet,
        });
    },
    [],
  );

  const startSequence = useCallback(() => {
    setDetails(false);
    setDemoLabel('');
    setTheme('N');
    stopFx.current();
    setPhase('shake');
    shakeAmt.current = 0.35;
    later(() => {
      setPhase('count');
      setCount(3);
      sfx.tick();
      shakeAmt.current = 0.5;
    }, 1700);
    later(() => { setCount(2); sfx.tick(); shakeAmt.current = 0.65; }, 2600);
    later(() => { setCount(1); sfx.tick(); shakeAmt.current = 0.8; }, 3500);
    later(() => { setPhase('pause'); shakeAmt.current = 0.05; }, 4400);
    later(() => { setPhase('hold'); setHold(0); shakeAmt.current = 0.1; }, 5900);
  }, []);

  // ── sunucudan sonucu al ──
  const fetchReveal = useCallback(async () => {
    try {
      const r = await api.reveal(token);
      setData(r);
      if (r.status === 'wait') {
        setPhase('wait');
        const offset = r.now - Date.now();
        const target = Date.parse(r.revealAt);
        const tick = () => {
          const left = target - (Date.now() + offset);
          setRemaining(Math.max(0, left));
          if (left <= 0) {
            window.clearInterval(iv);
            // herkes aynı saniyede istek atmasın diye küçük rastgele gecikme
            later(() => void fetchReveal(), 400 + Math.random() * 1600);
          }
        };
        const iv = window.setInterval(tick, 1000);
        timers.current.push(iv as unknown as number);
        tick();
        return;
      }
      if (r.status === 'revealed' && seen) {
        setDetails(true);
        boom(r.gender, { quiet: true });
        return;
      }
      startSequence();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Kutu açılamadı.');
      setPhase('error');
    }
  }, [token, seen, boom, startSequence]);

  const fetchedOnce = useRef(false);
  useEffect(() => {
    if (fetchedOnce.current) return; // StrictMode'da çift istek / çift animasyon olmasın
    fetchedOnce.current = true;
    void fetchReveal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── basılı tutma ──
  useEffect(() => {
    if (phase !== 'hold') return;
    let raf = 0;
    let p = 0;
    let last = performance.now();
    let pulses = 0;
    const DURATION = 2.4;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      p = holding.current ? p + dt / DURATION : Math.max(0, p - dt / 1.4);
      shakeAmt.current = 0.1 + p * 1.1;
      if (Math.floor(p * 4) > pulses && holding.current) {
        pulses = Math.floor(p * 4);
        vibrate(25);
        sfx.tick();
      }
      setHold(p);
      if (p >= 1) {
        holding.current = false;
        const key: ThemeKey = data?.status === 'revealed' ? data.gender : 'N';
        boom(key);
        if (!demo) onSeen();
        later(() => setDetails(true), 2300);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, data, demo, boom, onSeen]);

  const showBoth = () => {
    setDetails(false);
    setDemoLabel('Kız bebek ise böyle görünecek:');
    boom('K');
    later(() => {
      setDemoLabel('Erkek bebek ise böyle görünecek:');
      boom('E');
    }, 4800);
    later(() => {
      setDemoLabel('');
      boom('N', { quiet: true });
      setDetails(true);
    }, 9600);
  };

  const revealed = data?.status === 'revealed' ? data : null;
  const isBoom = phase === 'boom';
  const t = THEMES[theme];
  const holdHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      holding.current = true;
    },
    onPointerUp: () => (holding.current = false),
    onPointerCancel: () => (holding.current = false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        holding.current = true;
      }
    },
    onKeyUp: () => (holding.current = false),
  };

  const days = Math.floor(remaining / 86_400_000);
  const hrs = Math.floor((remaining % 86_400_000) / 3_600_000);
  const mins = Math.floor((remaining % 3_600_000) / 60_000);
  const secs = Math.floor((remaining % 60_000) / 1000);

  return (
    <div className="screen center finale">
      {createPortal(
        <>
          <div className={`reveal-bg${isBoom && theme !== 'N' ? ' on' : ''}`} />
          {flashKey > 0 && <div className="flash" key={flashKey} />}
          <canvas ref={fxRef} className="fx-canvas" aria-hidden="true" />
        </>,
        document.body,
      )}
      <TopBar opened={4} left={demo ? <span className="pill" title="Önizleme">👀</span> : undefined} />

      {phase === 'loading' && <Spinner />}
      {phase === 'error' && <ErrorBox message={error} onRetry={() => { setPhase('loading'); void fetchReveal(); }} />}

      {phase === 'wait' && data?.status === 'wait' && (
        <>
          <h2 className="mt">Tüm kilitleri açtın! 🎉</h2>
          <p>Ama anne ve baba sırrı herkesle aynı anda paylaşmak istiyor. Kutu şu zamanda açılacak:</p>
          <p style={{ fontWeight: 800, fontSize: 20 }}>
            {new Date(data.revealAt).toLocaleString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', hour: '2-digit', minute: '2-digit' })}
          </p>
          <div className="box-wrap">
            <MagicBox light={4} className="breathe" />
          </div>
          <div className="timebox" aria-live="polite">
            {days > 0 && (
              <div><b>{days}</b><span>gün</span></div>
            )}
            <div><b>{String(hrs).padStart(2, '0')}</b><span>saat</span></div>
            <div><b>{String(mins).padStart(2, '0')}</b><span>dakika</span></div>
            <div><b>{String(secs).padStart(2, '0')}</b><span>saniye</span></div>
          </div>
          <p className="small muted mt">Bu sayfayı açık bırakabilirsin: saat gelince kutu kendiliğinden açılacak. Kapatırsan da sorun değil, linke tekrar girmen yeter.</p>
        </>
      )}

      {(phase === 'shake' || phase === 'count' || phase === 'pause' || phase === 'hold' || isBoom) && (
        <>
          {phase === 'shake' && <h2 className="mt">Tüm kilitler açıldı!<br />Kutu kıpır kıpır… 🫨</h2>}
          {phase === 'count' && (
            <div className="count-ring">
              <div className="countdown-num" key={count}>
                {count}
              </div>
            </div>
          )}
          {phase === 'pause' && <h2 className="mt" style={{ animation: 'fade 1s both' }}>Ve sır…</h2>}
          {phase === 'hold' && <h2 className="mt">Hazır mısın? 🤭</h2>}
          {isBoom && demoLabel && <p className="pill" style={{ marginTop: 8 }}>{demoLabel}</p>}
          {isBoom && (
            <div className={`big-reveal letters${theme === 'N' ? ' neutral' : ''}`} key={theme + flashKey} aria-label={t.title}>
              <Letters text={t.title} />
            </div>
          )}

          <div className="box-wrap" ref={boxRef} style={{ marginTop: isBoom ? 44 : 18, width: 'min(66vw, 250px)' }}>
            <div
              className="beams"
              style={{
                ['--beam' as string]: t.glow,
                opacity: isBoom ? 0.9 : phase === 'hold' ? 0.25 + hold * 0.6 : phase === 'shake' ? 0 : 0.3,
              }}
            />
            <MagicBox
              light={phase === 'shake' ? 3 : 4}
              openingLock={phase === 'shake' ? 4 : undefined}
              open={isBoom}
              glow={t.glow}
              mood={phase === 'count' || phase === 'hold' || phase === 'pause' || isBoom ? 'excited' : undefined}
            />
          </div>

          {phase === 'hold' && (
            <div style={{ width: '100%' }} className="mt">
              <button type="button" className="btn hold-btn" {...holdHandlers} aria-label="Kutuyu açmak için basılı tut">
                <span className="fill" style={{ width: `${hold * 100}%` }} />
                <span className="lbl">{hold > 0.02 ? (hold > 0.7 ? 'Bırakma! Az kaldı… 😱' : 'Basılı tut… 🤞') : '🎁 Kutuyu Aç (basılı tut)'}</span>
              </button>
              <p className="small muted mt">Parmağını butondan kaldırma, çubuk dolunca kutu açılacak!</p>
            </div>
          )}
        </>
      )}

      {isBoom && details && revealed && (
        <div className="stack" style={{ width: '100%', animation: 'enter .5s both' }}>
          <div className="card">
            <h3 style={{ marginBottom: 4 }}>{revealed.correct ? 'Tahminin doğru çıktı! 🎯' : 'Bu sefer olmadı 🙈'}</h3>
            <p className="small muted">Senin tahminin: {GUESS_LABEL[revealed.guess]}</p>
            {revealed.stats && (
              <>
                <p style={{ fontWeight: 800, margin: '10px 0 8px' }}>Herkesin tahminleri</p>
                <StatBar k={revealed.stats.K} e={revealed.stats.E} />
                <p className="tiny muted" style={{ margin: '8px 0 0' }}>{revealed.stats.total} kişi tahmin yaptı</p>
              </>
            )}
          </div>
          <div className="card soft">
            <p style={{ margin: 0 }}>📸 <b>Ekran görüntüsü al ve aileye gönder!</b></p>
          </div>
          <a className="btn wa" href={shareUrl()} target="_blank" rel="noopener noreferrer">
            💬 Arkadaşına gönder
          </a>
          <button className="btn ghost" onClick={startSequence}>
            Açılışı tekrar izle
          </button>
        </div>
      )}

      {isBoom && details && demo && (
        <div className="stack" style={{ width: '100%', animation: 'enter .5s both' }}>
          <div className="card soft">
            <p style={{ margin: 0 }}>
              Bu bir <b>önizleme</b>. Gerçek oyunda misafirler bu anda, sizin seçtiğiniz cinsiyete göre pembe ya da mavi bir
              açılış görecek.
            </p>
          </div>
          <button className="btn" onClick={showBoth}>
            👀 İki versiyonu da gör
          </button>
          {STATIC_BUILD && previewSetupLink && (
            <a className="btn mint" href={window.location.pathname}>
              🛠️ Kuruluma dön
            </a>
          )}
          {!NO_SERVER &&
            (previewSetupLink ? (
              <a className="btn mint" href="/ebeveyn">
                🛠️ Kurulumu Yap
              </a>
            ) : (
              <a className="btn mint" href="/ebeveyn">
                ← Ebeveyn paneline dön
              </a>
            ))}
          {onDemoRestart && (
            <button className="btn ghost" onClick={onDemoRestart}>
              Oyunu baştan dene
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Başlığı harf harf zıplatarak gösterir (kelimeler satır sonunda bölünmez). */
function Letters({ text }: { text: string }) {
  let n = 0;
  return (
    <>
      {text.split(' ').map((word, w) => (
        <span key={w}>
          {w > 0 && ' '}
          <span style={{ display: 'inline-block', whiteSpace: 'nowrap', animation: 'none' }}>
            {Array.from(word).map((ch, i) => (
              <span key={i} style={{ animationDelay: `${0.25 + n++ * 0.045}s` }}>
                {ch}
              </span>
            ))}
          </span>
        </span>
      ))}
    </>
  );
}

function StatBar({ k, e }: { k: number; e: number }) {
  const total = Math.max(1, k + e);
  const kp = Math.round((k / total) * 100);
  const ep = 100 - kp;
  return (
    <div className="stat-bar" role="img" aria-label={`Yüzde ${kp} kız, yüzde ${ep} erkek tahmini`}>
      <div style={{ width: `${Math.max(kp, k ? 18 : 0)}%`, background: '#FF6FAE' }}>{k ? `%${kp} Kız` : ''}</div>
      <div style={{ width: `${Math.max(ep, e ? 18 : 0)}%`, background: '#4C9DF5' }}>{e ? `%${ep} Erkek` : ''}</div>
    </div>
  );
}
