import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../lib/api';
import { sfx } from '../../lib/sound';
import type { QuizQuestion, Sym } from '../../lib/types';
import { ErrorBox, Modal, Spinner } from '../../components/ui';

interface Props {
  token: string;
  onToken: (t: string) => void; // hata sayacı jetonda tutulur
  onWin: (token: string, piece: Sym) => void;
  onBadToken: () => void;
}

export function QuizGame({ token, onToken, onWin, onBadToken }: Props) {
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [hint, setHint] = useState<Record<string, number[]> | null>(null);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ score: number; hintUnlocked: boolean } | null>(null);

  const load = useCallback(
    async (tok: string) => {
      setError('');
      setQuestions(null);
      try {
        const r = await api.quiz(tok);
        setQuestions(r.questions);
        setHint(r.hint);
        setIdx(0);
        setAnswers({});
      } catch (e) {
      if (e instanceof ApiError && e.code === 'bad_token') return onBadToken();
        setError(e instanceof ApiError ? e.message : 'Sorular yüklenemedi.');
      }
    },
    [],
  );

  useEffect(() => {
    void load(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (all: Record<string, number>) => {
    setSending(true);
    setError('');
    try {
      const r = await api.quizSubmit(token, all);
      if (r.ok && r.piece) {
        sfx.match();
        onWin(r.token, r.piece);
      } else {
        sfx.fail();
        onToken(r.token);
        setResult({ score: r.score, hintUnlocked: !!r.hintUnlocked });
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'bad_token') return onBadToken();
      setError(e instanceof ApiError ? e.message : 'Gönderilemedi.');
    } finally {
      setSending(false);
    }
  };

  const choose = (qid: string, opt: number) => {
    sfx.tap();
    const next = { ...answers, [qid]: opt };
    setAnswers(next);
    window.setTimeout(() => {
      if (!questions) return;
      if (idx < questions.length - 1) setIdx(idx + 1);
      else void submit(next);
    }, 260);
  };

  if (error && !questions) return <ErrorBox message={error} onRetry={() => load(token)} />;
  if (!questions) return <Spinner />;

  const q = questions[idx];
  const removed = hint?.[q.id] ?? [];
  return (
    <div>
      <div className="dots" aria-label={`Soru ${idx + 1} / ${questions.length}`}>
        {questions.map((qq, i) => (
          <i key={qq.id} className={i === idx ? 'on' : answers[qq.id] !== undefined ? 'done' : ''} />
        ))}
      </div>
      <div className="card" key={q.id} style={{ animation: 'enter .35s both' }}>
        <p className="small muted" style={{ marginBottom: 4 }}>
          Soru {idx + 1}/{questions.length}
          {hint && ' · 🪄 50/50 ipucu açık'}
        </p>
        <h3 style={{ fontSize: 22 }}>{q.q}</h3>
        <div className="stack mt">
          {q.options.map((o, i) => (
            <button
              key={i}
              type="button"
              className={`btn white opt${answers[q.id] === i ? ' chosen' : ''}${removed.includes(i) ? ' gone' : ''}`}
              disabled={sending || removed.includes(i)}
              onClick={() => choose(q.id, i)}
            >
              <span style={{ opacity: 0.55 }}>{'ABCD'[i]})</span> {o}
            </button>
          ))}
        </div>
      </div>
      <div className="row mt" style={{ alignItems: 'center' }}>
        {idx > 0 ? (
          <button className="btn ghost" style={{ width: 'auto', flex: 'none' }} onClick={() => setIdx(idx - 1)} disabled={sending}>
            ← Geri
          </button>
        ) : (
          <span />
        )}
        {sending && <span className="small muted" style={{ textAlign: 'right' }}>Cevaplar kontrol ediliyor…</span>}
      </div>
      {error && <div className="err mt">{error}</div>}

      {result && (
        <Modal>
          <div className="em">🙈</div>
          <h2>5 sorudan {result.score} doğru</h2>
          <p>Kilidi açmak için en az 3 doğru lazım. Bir daha dene, sen yaparsın!</p>
          {result.hintUnlocked && <div className="ok-banner small">🪄 İpucu açıldı: her soruda iki yanlış şık elenecek.</div>}
          <button
            className="btn mt"
            onClick={() => {
              setResult(null);
              void load(token); // onToken sonrası prop zaten en güncel jeton
            }}
          >
            Tekrar dene
          </button>
        </Modal>
      )}
    </div>
  );
}
