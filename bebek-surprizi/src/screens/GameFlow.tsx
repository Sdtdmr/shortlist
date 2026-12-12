/**
 * Misafir (ve önizleme) akışı: isim+tahmin → 4 kilit → final.
 * İlerleme localStorage'da tutulur (kaldığı yerden devam). Cinsiyet ASLA burada saklanmaz.
 */
import { lazy, Suspense, useCallback, useState } from 'react';
import { MagicBox } from '../components/Art';
import { Modal, Spinner, TopBar } from '../components/ui';
import { api, ApiError, tokenLocks } from '../lib/api';
import { load, remove, save } from '../lib/storage';
import type { Gender, Sym } from '../lib/types';
import { GuestIntro } from './GuestIntro';
import { STATIC_BUILD } from '../lib/env';
import { readConfig } from '../lib/staticConfig';
import { PieceEarned } from './PieceEarned';
import { MemoryGame } from './games/MemoryGame';
import { QuizGame } from './games/QuizGame';
import { CodeBox } from './games/CodeBox';

const FlightGame = lazy(() => import('./games/FlightGame').then((m) => ({ default: m.FlightGame })));
const Finale = lazy(() => import('./Finale').then((m) => ({ default: m.Finale })));

interface Progress {
  v: 1;
  token: string;
  name: string;
  guess: Gender;
  pieces: Sym[];
  fails: Record<string, number>;
  seen?: boolean;
}

const LOCK_INFO = [
  {
    title: 'Hafıza Kartları',
    em: '🃏',
    text: 'Leylek kutuyu getirirken bebek eşyaları etrafa saçılmış! 60 saniye içinde 6 çifti eşleştir.',
    easy: 'Kolay mod: 90 saniye ve başta kartlara kısa bir bakış hakkı. 👀',
  },
  {
    title: 'Leylek Uçuşu',
    em: '🕊️',
    text: 'Ekrana her dokunuşta leylek yükselir. Bulutlara ve çimenlere değmeden 10 yıldız topla!',
    easy: 'Kolay mod: bulutların arası daha geniş, leylek daha sakin. 🪶',
  },
  {
    title: 'Balon Yarışması',
    em: '🎈',
    text: 'Her sorunun cevapları balonlarda uçuşuyor. Doğru balonu patlat! 5 sorudan en az 3 doğru lazım.',
    easy: '',
  },
  {
    title: 'Şifreli Kutu',
    em: '🔐',
    text: 'Kazandığın 3 şifre parçasını, bilmecenin söylediği doğru sırayla kutuya gir.',
    easy: '',
  },
];

/** Jetondaki bit maskesinden kaçıncı kilitte olunduğunu bul (1..4, 5 = final). */
function stepOf(token: string) {
  const l = tokenLocks(token);
  let n = 0;
  while (n < 4 && l & (1 << n)) n++;
  return n + 1;
}

interface Props {
  demo: boolean;
  eventName: string | null;
  previewSetupLink?: boolean;
}

export function GameFlow({ demo, eventName, previewSetupLink }: Props) {
  // GitHub Pages sürümünde her paylaşım linkinin ilerlemesi ayrı tutulur.
  const key = demo ? 'bs.demo.v1' : STATIC_BUILD ? `bs.guest.v1.${readConfig()?.id ?? 'x'}` : 'bs.guest.v1';
  const [progress, setProgress] = useState<Progress | null>(() => {
    const p = load<Progress>(key);
    return p && p.v === 1 && typeof p.token === 'string' ? p : null;
  });
  const [phase, setPhase] = useState<'intro' | 'play' | 'piece'>('intro');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<null | { em: string; title: string; text: string; extra?: string; action: string; onAction: () => void }>(null);

  const update = useCallback(
    (patch: Partial<Progress>) => {
      setProgress((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...patch };
        save(key, next);
        return next;
      });
    },
    [key],
  );

  const reset = useCallback(() => {
    remove(key);
    setProgress(null);
    setPhase('intro');
    setModal(null);
  }, [key]);

  const handleApiError = (e: unknown, retry: () => void) => {
    if (e instanceof ApiError && e.code === 'bad_token') {
      setModal({ em: '🧭', title: 'Oturum bulunamadı', text: 'Oyun bilgilerin geçersiz olmuş. Baştan başlaman gerekiyor.', action: 'Baştan başla', onAction: reset });
      return;
    }
    setModal({
      em: e instanceof ApiError && e.code === 'too_fast' ? '🐢' : '📶',
      title: e instanceof ApiError && e.code === 'too_fast' ? 'Hop, dur bakalım!' : 'Bir aksilik oldu',
      text: e instanceof Error ? e.message : 'Bilinmeyen hata',
      action: 'Tekrar dene',
      onAction: () => {
        setModal(null);
        retry();
      },
    });
  };

  // ─── başlangıç ───
  const start = async (name: string, guess: Gender) => {
    setBusy(true);
    setError('');
    try {
      const { token } = await api.start(name, guess, demo);
      const p: Progress = { v: 1, token, name, guess, pieces: [], fails: {} };
      save(key, p);
      setProgress(p);
      setPhase('intro');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Başlatılamadı.');
    } finally {
      setBusy(false);
    }
  };

  if (!progress) {
    return <GuestIntro eventName={eventName} demo={demo} busy={busy} error={error} onStart={start} />;
  }

  const step = stepOf(progress.token);
  const opened = step - 1;

  // ─── final ───
  if (step === 5) {
    return (
      <Suspense fallback={<Spinner />}>
        <Finale
          token={progress.token}
          demo={demo}
          seen={!!progress.seen}
          onSeen={() => update({ seen: true })}
          onDemoRestart={demo ? reset : undefined}
          previewSetupLink={previewSetupLink}
        />
      </Suspense>
    );
  }

  // ─── parça kazanıldı ekranı ───
  if (phase === 'piece' && opened >= 1 && progress.pieces[opened - 1]) {
    return <PieceEarned lock={opened} piece={progress.pieces[opened - 1]} pieces={progress.pieces} onNext={() => setPhase('intro')} />;
  }

  const info = LOCK_INFO[step - 1];
  const fails = progress.fails[String(step)] ?? 0;
  const easy = fails >= 3;

  const won = (token: string, piece?: Sym) => {
    const pieces = piece ? [...progress.pieces.slice(0, step - 1), piece] : progress.pieces;
    update({ token, pieces });
    setAttempt((a) => a + 1);
    setPhase(piece ? 'piece' : 'intro');
  };

  const failed = (title: string, em: string) => {
    const n = fails + 1;
    update({ fails: { ...progress.fails, [String(step)]: n } });
    setModal({
      em,
      title,
      text: 'Can kaybı yok, hemen bir daha dene!',
      extra: n === 3 ? `🪄 İpucu açıldı! ${info.easy}` : undefined,
      action: 'Tekrar dene',
      onAction: () => {
        setModal(null);
        setAttempt((a) => a + 1);
      },
    });
  };

  // İstemcide doğrulanan oyunlar (1 ve 2) bitince sunucudan imzalı jeton al.
  const completeLock = async (lock: 1 | 2) => {
    setBusy(true);
    try {
      const r = await api.complete(progress.token, lock);
      won(r.token, r.piece);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'too_fast') {
        handleApiError(e, () => setAttempt((a) => a + 1));
      } else {
        handleApiError(e, () => void completeLock(lock));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <TopBar opened={opened} current={step} left={demo ? <span className="pill">👀</span> : undefined} />

      {phase === 'intro' ? (
        <div className="screen center">
          <span className="kicker">
            Kilit {step} / 4
          </span>
          <h2>
            {info.em} {info.title}
          </h2>
          <div className="box-wrap" style={{ width: 200 }}>
            <MagicBox light={opened} highlightNext className="breathe" />
          </div>
          {progress.pieces.length > 0 && (
            <div className="inv-row" aria-label="Kazanılan şifre parçaları">
              {[0, 1, 2].map((i) => (
                <span key={i} className={`inv-slot${progress.pieces[i] ? ' got' : ''}`}>{progress.pieces[i]?.e ?? '?'}</span>
              ))}
            </div>
          )}
          <p>{info.text}</p>
          {easy && info.easy && <div className="ok-banner small">{info.easy}</div>}
          {step === 1 && progress.pieces.length === 0 && (
            <p className="small muted">
              Merhaba {progress.name || 'misafir'}! Tahminin kilitlendi 🔒 Her kilit sana bir <b>şifre parçası</b> kazandıracak.
            </p>
          )}
          <div className="grow" />
          <button className="btn cta mt" onClick={() => setPhase('play')}>
            Başla!
          </button>
        </div>
      ) : (
        <div className="screen" key={`${step}-${attempt}`}>
          <h3 style={{ textAlign: 'center' }}>
            {info.em} {info.title}
          </h3>
          {step === 1 && (
            <MemoryGame easy={easy} onWin={() => void completeLock(1)} onFail={() => failed('Süre doldu! ⏰', '🙈')} />
          )}
          {step === 2 && (
            <Suspense fallback={<Spinner />}>
              <FlightGame easy={easy} onWin={() => void completeLock(2)} onFail={() => failed('Pof! Leylek buluta daldı', '☁️')} />
              <p className="small muted" style={{ textAlign: 'center', marginTop: 10 }}>
                Dokundukça yüksel, bırakınca süzül.
              </p>
            </Suspense>
          )}
          {step === 3 && <QuizGame token={progress.token} onToken={(t) => update({ token: t })} onWin={(t, p) => won(t, p)} onBadToken={reset} />}
          {step === 4 && <CodeBox token={progress.token} onToken={(t) => update({ token: t })} onWin={(t) => won(t)} onBadToken={reset} />}
          {busy && <p className="small muted" style={{ textAlign: 'center' }}>Kilit açılıyor… 🔑</p>}
        </div>
      )}

      {modal && (
        <Modal>
          <div className="em">{modal.em}</div>
          <h2>{modal.title}</h2>
          <p>{modal.text}</p>
          {modal.extra && <div className="ok-banner small">{modal.extra}</div>}
          <button className="btn mt" onClick={modal.onAction}>
            {modal.action}
          </button>
        </Modal>
      )}
    </div>
  );
}
