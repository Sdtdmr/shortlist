import { useState } from 'react';
import { MagicBox, Stork } from '../components/Art';
import { TopBar } from '../components/ui';
import { sfx } from '../lib/sound';
import type { Gender } from '../lib/types';
import { NO_SERVER } from '../lib/env';

interface Props {
  eventName: string | null;
  demo: boolean;
  busy: boolean;
  error: string;
  onStart: (name: string, guess: Gender) => void;
}

export function GuestIntro({ eventName, demo, busy, error, onStart }: Props) {
  const [name, setName] = useState('');
  const [guess, setGuess] = useState<Gender | null>(null);

  return (
    <div className="screen">
      <TopBar left={demo ? <span className="pill">👀 Önizleme</span> : undefined} />
      <div className="center" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div className="fly-in">
          <Stork className="stork-fly" />
        </div>
        <span className="kicker">🎁 Leylek Postası</span>
        <h1 className="hero-title">Bir sır var…</h1>
        <p>
          {eventName ? <b>{eventName}</b> : 'Minik bebek'} için leylek sihirli bir kutu getirdi. Kutunun içinde bebeğin en
          büyük sırrı saklı: <b>kız mı, erkek mi?</b>
        </p>
        <p className="muted small">Kutu 4 kilitle kapalı. Hepsini aç, sırrı ilk öğrenenlerden ol!</p>
        <div className="box-wrap drop-in" style={{ width: 170 }}>
          <MagicBox className="breathe" />
        </div>
      </div>

      <div className="card stack mt">
        <label className="field">
          <span>Adın ya da takma adın</span>
          <input
            className="input"
            value={name}
            maxLength={40}
            autoComplete="nickname"
            placeholder="Örn: Ayşe Teyze"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div>
          <p style={{ margin: '6px 0 10px', fontWeight: 800, fontSize: 19 }}>Sence kız mı, erkek mi? 🤔</p>
          <div className="guess-grid">
            {(
              [
                ['K', 'Kız', '👧'],
                ['E', 'Erkek', '👦'],
              ] as const
            ).map(([g, label, em]) => (
              <button
                key={g}
                type="button"
                className={`guess-btn${guess === g ? ' on' : ''}`}
                onClick={() => {
                  sfx.tap();
                  setGuess(g);
                }}
                aria-pressed={guess === g}
              >
                <span className="em">{em}</span>
                {label}
              </button>
            ))}
          </div>
        </div>
        {error && <div className="err">{error}</div>}
        <button className="btn cta" disabled={!guess || busy} onClick={() => guess && onStart(name.trim(), guess)}>
          {busy ? 'Kutu hazırlanıyor…' : 'Tahminimi kilitle, başla! 🔓'}
        </button>
      </div>
      {!demo && !NO_SERVER && (
        <p className="footer-link">
          <a href="/ebeveyn">Anne-Baba Girişi</a>
        </p>
      )}
    </div>
  );
}
