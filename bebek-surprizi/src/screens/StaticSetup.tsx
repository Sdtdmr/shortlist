/**
 * GitHub Pages sürümü — tek seferlik kurulum: ad, cinsiyet, açılış zamanı → paylaşım linki.
 * Cinsiyet şifrelenip linkin içine konur; bu cihaz linki hatırlar (tekrar açınca doğrudan paylaşım ekranı).
 */
import { useState } from 'react';
import { MagicBox, Stork } from '../components/Art';
import { Modal, TopBar } from '../components/ui';
import { load, remove, save } from '../lib/storage';
import { cryptoAvailable, makeConfig, shareLink } from '../lib/staticConfig';
import type { Gender } from '../lib/types';
import { GenderPicker, RevealPicker, toLocalInput } from './parent/parts';

const LINK_KEY = 'bs.static.link';

interface Saved {
  link: string;
  name: string;
}

export function hasSavedLink() {
  return !!load<Saved>(LINK_KEY)?.link;
}

export function StaticSetup({ onTry }: { onTry: () => void }) {
  const [saved, setSaved] = useState<Saved | null>(() => load<Saved>(LINK_KEY));
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const [mode, setMode] = useState<'instant' | 'scheduled'>('instant');
  const [at, setAt] = useState(toLocalInput(null));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (saved) {
    const msg = `Bir sır var... 🎁\n${saved.name} için leylek sihirli bir kutu getirdi! Oyunu bitiren, bebeğin cinsiyetini öğreniyor. Sen de dene 👉 ${saved.link}`;
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(saved.link);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        window.prompt('Linki kopyalayın:', saved.link);
      }
    };
    return (
      <div className="screen center">
        <TopBar left={<span className="pill">✅ Kurulum tamam</span>} />
        <div className="box-wrap drop-in" style={{ width: 160 }}>
          <MagicBox className="breathe" light={4} />
        </div>
        <h1>Paylaşım linkin hazır! 🎉</h1>
        <p>
          Cinsiyet <b>şifrelenerek</b> linkin içine kondu. Linki açan herkes oyunu oynayacak ve 4 kilidi açınca sırrı öğrenecek.
        </p>
        <div className="stack" style={{ width: '100%' }}>
          <a className="btn wa cta" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer">
            💬 WhatsApp'ta paylaş
          </a>
          <button className="btn white" onClick={copy}>
            {copied ? 'Kopyalandı ✓' : '🔗 Linki kopyala'}
          </button>
          <a className="btn mint" href={saved.link} onClick={() => window.setTimeout(() => window.location.reload(), 50)}>
            🎮 Bu linkle oyunu aç
          </a>
        </div>
        <div className="card soft small mt" style={{ textAlign: 'left', width: '100%' }}>
          ⚠️ Linki gönderirken <b>tamamını</b> kopyala: sonundaki uzun şifreli kısım (#k=…) sırrı taşıyor. Linkin kendisine bakan
          kimse cinsiyeti göremez.
        </div>
        <button className="btn ghost mt" onClick={() => setConfirmReset(true)}>
          Baştan kur (yeni link)
        </button>
        {confirmReset && (
          <Modal>
            <div className="em">🔁</div>
            <h2>Yeni link oluşturulsun mu?</h2>
            <p>Daha önce gönderdiğin link çalışmaya devam eder ama ayarlar yeni linkte geçerli olur. Herkese yeni linki göndermen gerekir.</p>
            <div className="stack">
              <button
                className="btn"
                onClick={() => {
                  remove(LINK_KEY);
                  setSaved(null);
                  setStep(1);
                  setConfirmReset(false);
                }}
              >
                Evet, baştan kur
              </button>
              <button className="btn white" onClick={() => setConfirmReset(false)}>
                Vazgeç
              </button>
            </div>
          </Modal>
        )}
      </div>
    );
  }

  const finish = async () => {
    setError('');
    if (!cryptoAvailable()) return setError('Bu tarayıcı şifrelemeyi desteklemiyor. Sayfayı https:// adresinden açın.');
    let revealAt: string | null = null;
    if (mode === 'scheduled') {
      const t = new Date(at).getTime();
      if (!Number.isFinite(t)) return setError('Lütfen geçerli bir tarih ve saat seçin.');
      if (t < Date.now()) return setError('Seçtiğiniz zaman geçmişte kalmış.');
      revealAt = new Date(t).toISOString();
    }
    setBusy(true);
    try {
      const cfg = await makeConfig(name.trim(), gender!, revealAt);
      const s: Saved = { link: shareLink(cfg), name: name.trim() };
      save(LINK_KEY, s);
      setSaved(s);
      window.scrollTo({ top: 0 });
    } catch {
      setError('Link oluşturulamadı, tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    setError('');
    if (step === 1 && !name.trim()) return setError('Lütfen misafirlerin göreceği bir ad yazın.');
    if (step === 2 && !gender) return setError('Lütfen cinsiyeti seçin.');
    if (step === 3) return void finish();
    setStep(step + 1);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="screen">
      <TopBar left={<span className="pill">🛠️ Kurulum · {step + 1}/4</span>} />
      {step === 0 && (
        <div className="center stack" style={{ textAlign: 'center' }}>
          <Stork className="stork-fly" />
          <h1>Hoş geldin! 👋</h1>
          <p>
            Kurulum 1 dakika sürer ve <b>bir kez</b> yapılır. Sonunda sana özel bir paylaşım linki oluşacak; arkadaşlarına onu
            göndereceksin.
          </p>
          <div className="card soft small" style={{ textAlign: 'left' }}>
            🔐 Seçtiğin cinsiyet şifrelenerek linkin içine konur. Linke bakan kimse göremez; misafirler ancak oyunu bitirince
            öğrenir.
          </div>
          <button className="btn white" onClick={onTry}>
            👀 Önce oyunu dene
          </button>
          <button className="btn cta" onClick={() => setStep(1)}>
            Kuruluma başla
          </button>
        </div>
      )}
      {step === 1 && (
        <div className="stack">
          <h2>Misafirler hangi adı görsün?</h2>
          <p className="muted">Oyunun başında “… için leylek sihirli bir kutu getirdi” diye görünecek.</p>
          <input className="input" autoFocus value={name} maxLength={60} placeholder="Örn: Yıldız Ailesinin Bebeği" onChange={(e) => setName(e.target.value)} />
          <p className="small muted">Bebeğin lakabını da yazabilirsin: “Minik Fasulye” gibi 🫘</p>
        </div>
      )}
      {step === 2 && (
        <div className="stack">
          <h2>Bebeğinizin cinsiyeti</h2>
          <p className="muted">Etrafta meraklı gözler olmadığından emin ol 🤫</p>
          {gender ? (
            <div className="ok-banner" style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 40 }}>🔒</div>
              <b>Cinsiyet seçildi ✓</b>
              <p className="small muted" style={{ margin: 0 }}>Seçimin gizli tutuluyor.</p>
              <button className="btn ghost" onClick={() => setGender(null)}>
                Yeniden seç
              </button>
            </div>
          ) : (
            <GenderPicker onPick={setGender} confirmText="Bu bilgi şifrelenip paylaşım linkine konacak." />
          )}
        </div>
      )}
      {step === 3 && (
        <div className="stack">
          <h2>Sır ne zaman açılsın?</h2>
          <RevealPicker
            mode={mode}
            at={at}
            onChange={(m, a) => {
              setMode(m);
              setAt(a);
            }}
          />
        </div>
      )}
      {error && <div className="err mt">{error}</div>}
      {step > 0 && (
        <div className="row mt-lg">
          <button className="btn white" style={{ flex: '0 0 35%' }} onClick={() => setStep(step - 1)} disabled={busy}>
            ← Geri
          </button>
          <button className="btn cta" onClick={next} disabled={busy}>
            {step === 3 ? (busy ? 'Hazırlanıyor…' : 'Linki oluştur 🎉') : 'Devam →'}
          </button>
        </div>
      )}
    </div>
  );
}
