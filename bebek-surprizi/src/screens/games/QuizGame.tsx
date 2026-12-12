/**
 * Kilit 3 — Balon Yarışması: soru yukarıda, cevaplar balonlarda. Doğru balonu patlat!
 * Her cevaptan sonra anında doğru/yanlış gösterilir. 5 sorudan en az 3 doğru gerekir;
 * olmazsa yeni sorularla tekrar denenir (cevaplar görüldüğü için aynı sorular gelmez).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { BalloonShape, Burst } from '../../components/Art';
import { ErrorBox, Modal, Spinner } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { vibrate } from '../../lib/motion';
import { sfx } from '../../lib/sound';
import type { QuizView, Sym } from '../../lib/types';

interface Props {
  token: string;
  onToken: (t: string) => void;
  onWin: (token: string, piece: Sym) => void;
  onBadToken: () => void;
}

const COLORS = ['#FFD966', '#8FD9B6', '#FFB38A', '#C9E57A'];
const PASS = 3;

interface Feedback {
  choice: number;
  correct: boolean;
  correctIndex: number;
}

export function QuizGame({ token, onToken, onWin, onBadToken }: Props) {
  const [view, setView] = useState<QuizView | null>(null);
  const [idx, setIdx] = useState(0);
  const [pending, setPending] = useState<number | null>(null);
  const [fb, setFb] = useState<Feedback | null>(null);
  const [error, setError] = useState('');
  const [failInfo, setFailInfo] = useState<{ score: number; hintUnlocked: boolean } | null>(null);
  const [won, setWon] = useState(false);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const load = useCallback(async () => {
    setError('');
    setView(null);
    setFb(null);
    try {
      const v = await api.quiz(tokenRef.current);
      setView(v);
      const first = v.results.findIndex((r) => !r);
      setIdx(first < 0 ? v.questions.length - 1 : first);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'bad_token') return onBadToken();
      setError(e instanceof ApiError ? e.message : 'Sorular yüklenemedi.');
    }
  }, [onBadToken]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pop = async (choice: number) => {
    if (!view || fb || pending !== null) return;
    setPending(choice);
    sfx.tap();
    try {
      const r = await api.quizAnswer(tokenRef.current, idx, choice);
      onToken(r.token);
      setFb({ choice, correct: r.correct, correctIndex: r.correctIndex });
      setView((v) => v && { ...v, results: v.results.map((x, i) => (i === idx ? { correct: r.correct, correctIndex: r.correctIndex } : x)) });
      if (r.correct) {
        sfx.pop();
        sfx.match();
        vibrate(40);
      } else {
        sfx.pop();
        sfx.fail();
        vibrate([30, 40, 30]);
      }
      if (r.done?.passed && r.done.piece) {
        const piece = r.done.piece;
        setWon(true);
        window.setTimeout(() => onWin(r.token, piece), 2200);
      } else if (r.done) {
        const info = { score: r.done.score, hintUnlocked: !!r.done.hintUnlocked };
        window.setTimeout(() => setFailInfo(info), 1700);
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'bad_token') return onBadToken();
      setError(e instanceof ApiError ? e.message : 'Gönderilemedi.');
    } finally {
      setPending(null);
    }
  };

  if (error && !view) return <ErrorBox message={error} onRetry={load} />;
  if (!view) return <Spinner />;

  const q = view.questions[idx];
  const removed = view.hint?.[q.id] ?? [];
  const score = view.results.filter((r) => r?.correct).length;
  const answered = view.results.filter(Boolean).length;
  const isLast = answered >= view.questions.length;

  return (
    <div>
      <div className="score-dots" aria-label={`${score} doğru, en az ${PASS} gerekli`}>
        {view.questions.map((qq, i) => {
          const r = view.results[i];
          return (
            <i key={qq.id} className={r ? (r.correct ? 'ok' : 'no') : i === idx ? 'on' : ''}>
              {r ? (r.correct ? '✓' : '✗') : ''}
            </i>
          );
        })}
      </div>

      <div className="card q-card" key={`q-${view.attempt}-${idx}`} style={{ animation: 'enter .4s both' }}>
        <div className="q-meta">
          <span>
            Soru {idx + 1}/{view.questions.length}
          </span>
          <span>
            ✅ {score} doğru · en az {PASS}
          </span>
        </div>
        <h3>{q.q}</h3>
        {!fb && <p className="small muted" style={{ margin: '6px 0 0' }}>🎈 Doğru cevabı taşıyan balonu patlat!</p>}
        {view.hint && !fb && <p className="small" style={{ margin: '4px 0 0' }}>🪄 İpucu: iki yanlış balon uçup gitti!</p>}
      </div>

      <div className="balloon-field" key={`f-${view.attempt}-${idx}`}>
        {q.options.map((o, i) => {
          if (removed.includes(i)) return <span key={i} />;
          let state = '';
          if (pending === i) state = 'wait';
          if (fb) {
            if (i === fb.choice) state = `pop ${fb.correct ? 'good' : 'bad'}`;
            else if (i === fb.correctIndex) state = 'right';
            else state = 'away';
          }
          return (
            <button
              key={i}
              type="button"
              className={`bl ${state}`}
              style={{ ['--d' as string]: `${i * 0.12}s` }}
              onClick={() => pop(i)}
              disabled={!!fb || pending !== null}
              aria-label={`${'ABCD'[i]} şıkkı: ${o}`}
            >
              <span className="bl-float">
                <span className="bl-balloon-wrap">
                  <BalloonShape color={COLORS[i]} className="bl-balloon" />
                  {fb && i === fb.choice && (
                    <Burst colors={fb.correct ? [COLORS[i], '#FFFFFF', '#5CC391', '#FFE27A'] : [COLORS[i], '#D8CBB8', '#FFFFFF']} count={14} distance={62} />
                  )}
                  {fb && i === fb.choice && fb.correct && <span className="plus-one">+1 ⭐</span>}
                </span>
                <span className="bl-tag">
                  <span className="bl-letter">{'ABCD'[i]}</span>
                  <span>{o}</span>
                  {fb && (i === fb.correctIndex ? ' ✓' : i === fb.choice ? ' ✗' : '')}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {fb && (
        <div className={`feedback ${fb.correct ? 'good' : 'bad'}`}>
          {fb.correct ? ['Doğru! 🎉', 'Harikasın! 🌟', 'Bildin! 👏'][idx % 3] : `Olmadı 🙈 Doğrusu: ${q.options[fb.correctIndex]}`}
        </div>
      )}
      {fb && !isLast && (
        <button
          className="btn mt"
          onClick={() => {
            setFb(null);
            setIdx((n) => n + 1);
          }}
        >
          Sonraki soru →
        </button>
      )}
      {won && <p style={{ textAlign: 'center', fontWeight: 800, marginTop: 12 }}>🎉 {score} doğru! Kilit açılıyor…</p>}
      {error && view && <div className="err mt">{error}</div>}

      {failInfo && (
        <Modal>
          <div className="em">🎈</div>
          <h2>5 sorudan {failInfo.score} doğru</h2>
          <p>Kilidi açmak için en az {PASS} doğru lazım. Yeni sorularla bir daha dene, sen yaparsın!</p>
          {failInfo.hintUnlocked && <div className="ok-banner small">🪄 İpucu açıldı: her soruda iki yanlış balon uçup gidecek.</div>}
          <button
            className="btn mt"
            onClick={() => {
              setFailInfo(null);
              void load();
            }}
          >
            Yeni sorularla dene
          </button>
        </Modal>
      )}
    </div>
  );
}
