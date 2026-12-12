import { useCallback, useEffect, useState } from 'react';
import { MagicBox, Stork } from '../../components/Art';
import { ErrorBox, Modal, Spinner, TopBar } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { sessionGet, sessionSet } from '../../lib/storage';
import type { Gender } from '../../lib/types';
import {
  emptyQuestion,
  GenderPicker,
  PinField,
  QuestionsEditor,
  questionsValid,
  RevealPicker,
  shareLinks,
  toLocalInput,
  type QuestionDraft,
} from './parts';

const SESSION_KEY = 'bs.parent.session';

interface Status {
  hasPin: boolean;
  configured: boolean;
  lockedForMs: number;
  sessionValid: boolean;
}

export default function ParentApp() {
  const [status, setStatus] = useState<Status | null>(null);
  const [session, setSession] = useState<string | null>(sessionGet(SESSION_KEY));
  const [error, setError] = useState('');
  const [justSetup, setJustSetup] = useState(false);

  const refresh = useCallback(() => {
    setError('');
    api
      .parent<Status>('status', { session })
      .then(setStatus)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Yüklenemedi.'));
  }, [session]);
  useEffect(refresh, [refresh]);

  const login = (s: string | null) => {
    sessionSet(SESSION_KEY, s);
    setSession(s);
  };

  if (error) return <ErrorBox message={error} onRetry={refresh} />;
  if (!status) return <Spinner />;

  if (session && status.sessionValid) {
    return <Dashboard session={session} justSetup={justSetup} onLogout={() => login(null)} />;
  }
  if (!status.hasPin) {
    return (
      <Setup
        onDone={(s) => {
          setJustSetup(true);
          login(s);
        }}
      />
    );
  }
  return <Login lockedForMs={status.lockedForMs} onDone={login} />;
}

/* ═══════════════════════════ Kurulum sihirbazı ═══════════════════════════ */
function Setup({ onDone }: { onDone: (session: string) => void }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const [mode, setMode] = useState<'instant' | 'scheduled'>('instant');
  const [at, setAt] = useState(toLocalInput(null));
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const steps = ['Hoş geldiniz', 'Ad', 'Cinsiyet', 'Zaman', 'Sorular', 'PIN'];
  const next = () => {
    setError('');
    setStep((s) => s + 1);
    window.scrollTo({ top: 0 });
  };

  const validateStep = (): string => {
    if (step === 1 && !name.trim()) return 'Lütfen misafirlerin göreceği bir ad yazın.';
    if (step === 2 && !gender) return 'Lütfen cinsiyeti seçin.';
    if (step === 3 && mode === 'scheduled') {
      const t = new Date(at).getTime();
      if (!Number.isFinite(t)) return 'Lütfen geçerli bir tarih ve saat seçin.';
      if (t < Date.now()) return 'Seçtiğiniz zaman geçmişte kalmış.';
    }
    if (step === 4) return questionsValid(questions);
    return '';
  };

  const finish = async () => {
    if (!/^\d{4,6}$/.test(pin)) return setError('PIN 4–6 haneli bir sayı olmalı.');
    if (pin !== pin2) return setError('İki PIN birbirini tutmuyor.');
    setBusy(true);
    setError('');
    try {
      const r = await api.parent<{ session: string }>('setup', {
        name: name.trim(),
        gender,
        pin,
        revealMode: mode,
        revealAt: mode === 'scheduled' ? new Date(at).toISOString() : null,
        questions,
      });
      onDone(r.session);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <TopBar left={<span className="pill">🛠️ Kurulum · {step + 1}/{steps.length}</span>} />

      {step === 0 && (
        <div className="center stack" style={{ textAlign: 'center' }}>
          <Stork className="stork-fly" />
          <h1>Hoş geldiniz! 👋</h1>
          <p>Kurulum 2 dakika sürer. Bebeğinizin cinsiyetini seçeceksiniz; bu bilgi <b>şifrelenerek</b> saklanır.</p>
          <div className="card soft small" style={{ textAlign: 'left' }}>
            🔐 Bu sayfayı hazırlayan kişi dahil kimse cinsiyeti göremez. Misafirler ancak 4 kilidi açınca öğrenir. Panelinizde de
            seçiminiz tekrar gösterilmez.
          </div>
          <a className="btn white" href="/?demo=1">👀 Önce oyunu önizle</a>
          <button className="btn" onClick={next}>Kuruluma başla</button>
        </div>
      )}

      {step === 1 && (
        <div className="stack">
          <h2>Misafirler hangi adı görsün?</h2>
          <p className="muted">Oyunun başında “… için leylek sihirli bir kutu getirdi” diye görünecek.</p>
          <input className="input" autoFocus value={name} maxLength={60} placeholder="Örn: Yıldız Ailesinin Bebeği" onChange={(e) => setName(e.target.value)} />
          <p className="small muted">Bebeğin lakabını da yazabilirsiniz: “Minik Fasulye” gibi 🫘</p>
        </div>
      )}

      {step === 2 && (
        <div className="stack">
          <h2>Bebeğinizin cinsiyeti</h2>
          <p className="muted">Etrafınızda meraklı gözler olmadığından emin olun 🤫</p>
          {gender ? (
            <div className="ok-banner center" style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 40 }}>🔒</div>
              <b>Cinsiyet seçildi ✓</b>
              <p className="small muted" style={{ margin: 0 }}>Seçiminiz gizli tutuluyor.</p>
              <button className="btn ghost" onClick={() => setGender(null)}>Yeniden seç</button>
            </div>
          ) : (
            <GenderPicker onPick={setGender} />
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

      {step === 4 && (
        <div className="stack">
          <h2>Kendi sorularınız <span className="muted small">(isteğe bağlı)</span></h2>
          <p className="muted">“Anne ile baba nerede tanıştı?” gibi ailenizi tanıyanların bileceği sorular ekleyebilirsiniz.</p>
          <QuestionsEditor value={questions} onChange={setQuestions} />
          {questions.length === 0 && (
            <button className="btn white" onClick={() => setQuestions([emptyQuestion()])}>
              ✍️ İlk soruyu yaz
            </button>
          )}
        </div>
      )}

      {step === 5 && (
        <div className="stack">
          <h2>Son adım: PIN belirleyin</h2>
          <p className="muted">Panele tekrar girmek ve ayarları değiştirmek için kullanılacak. 4–6 haneli bir sayı seçin.</p>
          <PinField label="PIN" value={pin} onChange={setPin} autoFocus />
          <PinField label="PIN (tekrar)" value={pin2} onChange={setPin2} />
        </div>
      )}

      {error && <div className="err mt">{error}</div>}
      <div className="grow" />
      {step > 0 && (
        <div className="row mt-lg">
          <button className="btn white" style={{ flex: '0 0 35%' }} onClick={() => setStep(step - 1)} disabled={busy}>
            ← Geri
          </button>
          {step < 5 ? (
            <button
              className="btn"
              onClick={() => {
                const v = validateStep();
                if (v) setError(v);
                else next();
              }}
            >
              {step === 4 && questions.length === 0 ? 'Bu adımı atla →' : 'Devam →'}
            </button>
          ) : (
            <button className="btn" onClick={finish} disabled={busy}>
              {busy ? 'Kaydediliyor…' : 'Kurulumu tamamla 🎉'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════ Giriş ═══════════════════════════ */
function Login({ lockedForMs, onDone }: { lockedForMs: number; onDone: (s: string) => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(lockedForMs > 0 ? lockMsg(lockedForMs) : '');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await api.parent<{ session: string }>('login', { pin });
      onDone(r.session);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'locked') setError(lockMsg(Number(e.data.retryAfterMs) || 600_000));
      else if (e instanceof ApiError && e.code === 'bad_pin') setError(`PIN hatalı. Kalan deneme: ${e.data.attemptsLeft}`);
      else setError(e instanceof ApiError ? e.message : 'Giriş yapılamadı.');
      setPin('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <TopBar left={<span className="pill">👪 Anne-Baba Girişi</span>} />
      <div className="center stack" style={{ textAlign: 'center' }}>
        <div className="box-wrap" style={{ width: 150 }}>
          <MagicBox className="breathe" />
        </div>
        <h2>PIN ile giriş</h2>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (pin.length >= 4) void submit();
          }}
        >
          <PinField label="PIN" value={pin} onChange={setPin} autoFocus />
          {error && <div className="err">{error}</div>}
          <button className="btn" disabled={busy || pin.length < 4}>
            {busy ? 'Kontrol ediliyor…' : 'Giriş yap'}
          </button>
        </form>
        <a className="btn ghost" href="/">← Oyuna dön</a>
      </div>
    </div>
  );
}

function lockMsg(ms: number) {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  return `Çok fazla hatalı deneme yapıldı. Lütfen ${m} dakika sonra tekrar deneyin. ⏳`;
}

/* ═══════════════════════════ Panel ═══════════════════════════ */
interface DashData {
  name: string;
  genderSet: boolean;
  revealMode: 'instant' | 'scheduled';
  revealAt: string | null;
  questions: QuestionDraft[];
  guests: { name: string; guess: Gender; startedAt: string; finished: boolean }[];
}

function Dashboard({ session, justSetup, onLogout }: { session: string; justSetup: boolean; onLogout: () => void }) {
  const [data, setData] = useState<DashData | null>(null);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<null | 'name' | 'time' | 'questions'>(null);
  const [changeGender, setChangeGender] = useState(false);
  const [toast, setToast] = useState(justSetup ? 'Hazır! 🎉 Artık linki paylaşabilirsiniz.' : '');
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => {
    api
      .parent<DashData>('dashboard', { session })
      .then(setData)
      .catch((e) => {
        if (e instanceof ApiError && e.code === 'no_session') onLogout();
        else setError(e instanceof ApiError ? e.message : 'Yüklenemedi.');
      });
  }, [session, onLogout]);
  useEffect(load, [load]);
  useEffect(() => {
    const iv = window.setInterval(load, 30_000); // misafir listesi kendiliğinden tazelensin
    return () => window.clearInterval(iv);
  }, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!data) return <Spinner />;

  const total = data.guests.length;
  const finished = data.guests.filter((g) => g.finished).length;
  const k = data.guests.filter((g) => g.guess === 'K').length;
  const kp = total ? Math.round((k / total) * 100) : 0;
  const { link, wa } = shareLinks(data.name);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      window.prompt('Linki kopyalayın:', link);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="screen">
      <TopBar
        left={<span className="pill">👪 Ebeveyn Paneli</span>}
      />
      {toast && (
        <div className="ok-banner" onClick={() => setToast('')}>
          {toast}
        </div>
      )}
      <h2 className="mt">{data.name}</h2>

      <div className="card stack">
        <div className="row" style={{ alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            <b>Cinsiyet ayarlandı ✓</b>
            <p className="small muted" style={{ margin: 0 }}>Şifreli saklanıyor, burada bile gösterilmez.</p>
          </div>
          <button className="btn white small-btn" style={{ flex: 'none' }} onClick={() => setChangeGender(true)}>
            Değiştir
          </button>
        </div>
      </div>

      <div className="card stack mt">
        <h3>📣 Paylaş</h3>
        <a className="btn wa" href={wa} target="_blank" rel="noopener noreferrer">
          💬 WhatsApp’ta paylaş
        </a>
        <div className="row">
          <button className="btn white" onClick={copy}>{copied ? 'Kopyalandı ✓' : '🔗 Linki kopyala'}</button>
          <a className="btn white" href="/?demo=1">👀 Önizle (demo)</a>
        </div>
      </div>

      <div className="card stack mt">
        <h3>📊 Misafirler</h3>
        <div className="stat-tiles">
          <div className="tile"><b>{total}</b><span>tahmin yaptı</span></div>
          <div className="tile"><b>{finished}</b><span>oyunu bitirdi</span></div>
        </div>
        {total > 0 && (
          <>
            <div className="stat-bar">
              <div style={{ width: `${Math.max(kp, k ? 16 : 0)}%`, background: '#FF6FAE' }}>{k ? `%${kp} Kız` : ''}</div>
              <div style={{ width: `${Math.max(100 - kp, total - k ? 16 : 0)}%`, background: '#4C9DF5' }}>{total - k ? `%${100 - kp} Erkek` : ''}</div>
            </div>
            <ul className="guest-list">
              {data.guests.slice(0, 200).map((g, i) => (
                <li key={i}>
                  <span style={{ flex: 1 }}>{g.name}</span>
                  <span className="chip">{g.guess === 'K' ? '💗 Kız' : '💙 Erkek'}</span>
                  <span className="tiny muted" style={{ width: 66, textAlign: 'right' }}>{g.finished ? 'bitirdi ✓' : 'oynuyor…'}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {total === 0 && <p className="muted small">Henüz kimse oynamadı. Linki paylaşınca tahminler burada görünecek.</p>}
      </div>

      <div className="card stack mt">
        <h3>⚙️ Ayarlar</h3>
        <SettingRow label="Görünen ad" value={data.name} onEdit={() => setEdit('name')} />
        <SettingRow
          label="Açılış zamanı"
          value={
            data.revealMode === 'instant' || !data.revealAt
              ? 'Oyunu bitiren hemen öğrenir'
              : new Date(data.revealAt).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' })
          }
          onEdit={() => setEdit('time')}
        />
        <SettingRow label="Kendi sorularınız" value={`${data.questions.length} soru`} onEdit={() => setEdit('questions')} />
      </div>

      <button className="btn ghost mt" onClick={onLogout}>Çıkış yap</button>

      {edit && (
        <EditModal
          kind={edit}
          data={data}
          session={session}
          onClose={(saved) => {
            setEdit(null);
            if (saved) {
              setToast('Kaydedildi ✓');
              load();
            }
          }}
        />
      )}
      {changeGender && (
        <ChangeGender
          session={session}
          onClose={(saved) => {
            setChangeGender(false);
            if (saved) setToast('Cinsiyet güncellendi ✓ (gizli)');
          }}
        />
      )}
    </div>
  );
}

function SettingRow({ label, value, onEdit }: { label: string; value: string; onEdit: () => void }) {
  return (
    <div className="row" style={{ alignItems: 'center' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <span className="small muted">{label}</span>
        <div style={{ overflowWrap: 'anywhere' }}>{value}</div>
      </div>
      <button className="btn white small-btn" style={{ flex: 'none' }} onClick={onEdit}>
        Düzenle
      </button>
    </div>
  );
}

function EditModal({ kind, data, session, onClose }: { kind: 'name' | 'time' | 'questions'; data: DashData; session: string; onClose: (saved: boolean) => void }) {
  const [name, setName] = useState(data.name);
  const [mode, setMode] = useState(data.revealMode);
  const [at, setAt] = useState(toLocalInput(data.revealAt));
  const [questions, setQuestions] = useState<QuestionDraft[]>(data.questions);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError('');
    let body: Record<string, unknown> = {};
    if (kind === 'name') {
      if (!name.trim()) return setError('Ad boş olamaz.');
      body = { name: name.trim() };
    }
    if (kind === 'time') {
      if (mode === 'scheduled' && !Number.isFinite(new Date(at).getTime())) return setError('Geçerli bir tarih seçin.');
      body = { revealMode: mode, revealAt: mode === 'scheduled' ? new Date(at).toISOString() : null };
    }
    if (kind === 'questions') {
      const v = questionsValid(questions);
      if (v) return setError(v);
      body = { questions };
    }
    setBusy(true);
    try {
      await api.parent('update', { session, ...body });
      onClose(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal>
      <div style={{ textAlign: 'left', maxHeight: '70vh', overflowY: 'auto' }} className="stack">
        <h3>{kind === 'name' ? 'Görünen ad' : kind === 'time' ? 'Açılış zamanı' : 'Kendi sorularınız'}</h3>
        {kind === 'name' && <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />}
        {kind === 'time' && (
          <RevealPicker
            mode={mode}
            at={at}
            onChange={(m, a) => {
              setMode(m);
              setAt(a);
            }}
          />
        )}
        {kind === 'questions' && <QuestionsEditor value={questions} onChange={setQuestions} />}
        {error && <div className="err">{error}</div>}
      </div>
      <div className="row mt">
        <button className="btn white" onClick={() => onClose(false)} disabled={busy}>Vazgeç</button>
        <button className="btn" onClick={save} disabled={busy}>{busy ? '…' : 'Kaydet'}</button>
      </div>
    </Modal>
  );
}

function ChangeGender({ session, onClose }: { session: string; onClose: (saved: boolean) => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const pick = async (gender: Gender) => {
    setBusy(true);
    setError('');
    try {
      await api.parent('change-gender', { session, pin, gender });
      onClose(true);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'bad_pin') setError(`PIN hatalı. Kalan deneme: ${e.data.attemptsLeft}`);
      else if (e instanceof ApiError && e.code === 'locked') setError(lockMsg(Number(e.data.retryAfterMs) || 600_000));
      else setError(e instanceof ApiError ? e.message : 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal>
      <div className="stack" style={{ textAlign: 'left' }}>
        <h3>Cinsiyeti değiştir</h3>
        <p className="small muted">Güvenlik için PIN’inizi tekrar girin, sonra yeni seçimi yapın.</p>
        <PinField label="PIN" value={pin} onChange={setPin} autoFocus />
        {pin.length >= 4 && !busy && <GenderPicker onPick={pick} confirmText="Önceki seçimin yerine bu kaydedilecek." />}
        {busy && <Spinner />}
        {error && <div className="err">{error}</div>}
        <button className="btn white" onClick={() => onClose(false)}>Vazgeç</button>
      </div>
    </Modal>
  );
}
