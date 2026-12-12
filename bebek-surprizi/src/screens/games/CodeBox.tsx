import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../../lib/api';
import { sfx } from '../../lib/sound';
import { vibrate } from '../../lib/motion';
import type { Sym } from '../../lib/types';
import { ErrorBox, Spinner } from '../../components/ui';

interface Props {
  token: string;
  onToken: (t: string) => void;
  onWin: (token: string) => void;
  onBadToken: () => void;
}

interface Riddle {
  intro: string;
  lines: string[];
  keys: Sym[];
  earned: Sym[];
  hint: Sym[];
}

export function CodeBox({ token, onToken, onWin, onBadToken }: Props) {
  const [riddle, setRiddle] = useState<Riddle | null>(null);
  const [code, setCode] = useState<Sym[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [shake, setShake] = useState(0);
  const [sending, setSending] = useState(false);

  const load = useCallback(async (tok: string) => {
    setError('');
    try {
      setRiddle(await api.riddle(tok));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'bad_token') return onBadToken();
      setError(e instanceof ApiError ? e.message : 'Bilmece yüklenemedi.');
    }
  }, []);

  useEffect(() => {
    void load(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const press = async (s: Sym) => {
    if (sending || code.length >= 3) return;
    sfx.tap();
    const next = [...code, s];
    setCode(next);
    setMsg('');
    if (next.length < 3) return;
    setSending(true);
    try {
      const r = await api.codeSubmit(token, next.map((x) => x.id));
      if (r.ok) {
        sfx.unlock();
        vibrate(60);
        onWin(r.token);
        return;
      }
      onToken(r.token);
      sfx.fail();
      vibrate([40, 40, 40]);
      setShake((n) => n + 1);
      setMsg(r.hintUnlocked ? 'Olmadı… ama yeni bir ipucu açıldı! 🪄' : 'Olmadı! Bilmeceyi bir daha oku 🧐');
      window.setTimeout(() => setCode([]), 450);
      if (r.hintUnlocked) await load(r.token);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'bad_token') return onBadToken();
      setMsg(e instanceof ApiError ? e.message : 'Gönderilemedi.');
      setCode([]);
    } finally {
      setSending(false);
    }
  };

  if (error && !riddle) return <ErrorBox message={error} onRetry={() => load(token)} />;
  if (!riddle) return <Spinner />;

  return (
    <div>
      <div className="riddle">
        <p className="small muted">📜 {riddle.intro}</p>
        {riddle.lines.map((l, i) => (
          <p key={i}>“{l}”</p>
        ))}
      </div>

      <p className="small muted mt" style={{ textAlign: 'center', marginBottom: 6 }}>
        Kazandığın şifre parçaları:
      </p>
      <div className="inventory">
        {riddle.earned.map((s) => (
          <span key={s.id} title={s.label}>{s.e}</span>
        ))}
      </div>

      <div className={`slots${shake ? ' shake-x' : ''}`} key={shake}>
        {[0, 1, 2].map((i) => {
          const h = riddle.hint[i];
          return (
            <div key={i} className={`slot${code[i] ? ' filled' : ''}${!code[i] && h ? ' hint' : ''}`}>
              {code[i]?.e ?? (h ? <span style={{ opacity: 0.35 }}>{h.e}</span> : '')}
            </div>
          );
        })}
      </div>
      {riddle.hint.length > 0 && (
        <p className="small" style={{ textAlign: 'center' }}>
          🪄 İpucu: {riddle.hint.map((h, i) => `${i + 1}. sırada ${h.e}`).join(', ')}
        </p>
      )}
      {msg && <p style={{ textAlign: 'center', fontWeight: 800 }}>{msg}</p>}

      <div className="keypad">
        {riddle.keys.map((k) => (
          <button key={k.id} type="button" className="key" onClick={() => press(k)} disabled={sending || code.length >= 3}>
            {k.e}
            <small>{k.label}</small>
          </button>
        ))}
      </div>
      <div className="row mt">
        <button className="btn white" onClick={() => setCode(code.slice(0, -1))} disabled={sending || !code.length}>
          ⌫ Sil
        </button>
      </div>
    </div>
  );
}
