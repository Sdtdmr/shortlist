import { useEffect, useState } from 'react';
import { MagicBox, Stork } from '../components/Art';
import { ErrorBox, Spinner, TopBar } from '../components/ui';
import { api, ApiError } from '../lib/api';
import type { EventState } from '../lib/types';
import { GameFlow } from './GameFlow';
import { DEMO_BUILD, STATIC_BUILD } from '../lib/env';
import { hasSavedLink, StaticSetup } from './StaticSetup';

export function Home() {
  const params = new URLSearchParams(window.location.search);
  const [state, setState] = useState<EventState | null>(null);
  const [error, setError] = useState('');
  const [demo, setDemo] = useState(params.get('demo') === '1');
  // Bu cihazda link daha önce oluşturulduysa doğrudan paylaşım ekranı açılır (tek seferlik kurulum).
  const [setup, setSetup] = useState(() => STATIC_BUILD && hasSavedLink());

  const fetchState = () => {
    setError('');
    api
      .state()
      .then(setState)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Yüklenemedi.'));
  };
  useEffect(fetchState, []);

  if (error) {
    return (
      <div className="screen">
        <TopBar />
        <ErrorBox message={error} onRetry={fetchState} />
      </div>
    );
  }
  if (!state) return <Spinner />;

  if (demo) {
    return <GameFlow demo eventName={state.name || 'Minik bebek'} previewSetupLink={!state.configured} />;
  }
  if (!state.configured && STATIC_BUILD && setup) return <StaticSetup onTry={() => setDemo(true)} />;
  if (!state.configured) return <PreviewWelcome onTry={() => setDemo(true)} onSetup={() => setSetup(true)} />;
  return <GameFlow demo={false} eventName={state.name} />;
}

/** Cinsiyet henüz ayarlanmamışken linki ilk açan kişi (anne/baba) bu ekranı görür. */
function PreviewWelcome({ onTry, onSetup }: { onTry: () => void; onSetup: () => void }) {
  return (
    <div className="screen center" style={{ position: 'relative' }}>
      <TopBar />
      <div className="fly-in">
        <Stork className="stork-fly" />
      </div>
      <span className="kicker">💌 Sana özel</span>
      <h1 className="hero-title">Sana küçük bir sürpriz hazırladım!</h1>
      <p>
        Bebeğinizin cinsiyetini sevdiklerinize oyunla açıklamanız için bir <b>“Leylek Postası”</b> kurdum. Önce oyunu
        dene, beğenirsen cinsiyeti <b>sadece sen</b> ayarla.
      </p>
      <div className="box-wrap drop-in" style={{ width: 160 }}>
        <MagicBox className="breathe" light={1} />
      </div>
      <div className="stack mt" style={{ width: '100%' }}>
        <button className="btn cta" onClick={onTry}>
          🎮 Oyunu Dene
        </button>
        {STATIC_BUILD ? (
          <button className="btn mint" onClick={onSetup}>
            🛠️ Kurulumu Yap
          </button>
        ) : DEMO_BUILD ? (
          <div className="card soft small" style={{ textAlign: 'left' }}>
            🧪 Bu bir <b>test linki</b>: oyunu baştan sona oynayabilirsin. Kurulum, ebeveyn paneli ve gerçek açılış yayındaki
            sitede (Vercel) çalışır.
          </div>
        ) : (
          <a className="btn mint" href="/ebeveyn">
            🛠️ Kurulumu Yap
          </a>
        )}
      </div>
      <div className="card soft small mt" style={{ textAlign: 'left' }}>
        🔐 Seçtiğin cinsiyet şifrelenerek saklanır. Bu sayfayı hazırlayan kişi dahil kimse göremez; misafirler ancak oyunu
        bitirince öğrenir.
      </div>
    </div>
  );
}
