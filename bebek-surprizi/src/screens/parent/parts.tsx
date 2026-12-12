import { useState } from 'react';
import { Modal } from '../../components/ui';
import type { Gender } from '../../lib/types';

export interface QuestionDraft {
  question: string;
  options: string[];
  correct: number;
}

export const emptyQuestion = (): QuestionDraft => ({ question: '', options: ['', '', '', ''], correct: 0 });

export function questionsValid(qs: QuestionDraft[]): string {
  for (const [i, q] of qs.entries()) {
    if (!q.question.trim()) return `${i + 1}. sorunun metni boş.`;
    if (q.options.some((o) => !o.trim())) return `${i + 1}. soruda boş şık var.`;
    if (new Set(q.options.map((o) => o.trim().toLocaleLowerCase('tr'))).size !== 4) return `${i + 1}. soruda aynı şık iki kez yazılmış.`;
  }
  return '';
}

export function QuestionsEditor({ value, onChange }: { value: QuestionDraft[]; onChange: (v: QuestionDraft[]) => void }) {
  const set = (i: number, patch: Partial<QuestionDraft>) => onChange(value.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  return (
    <div>
      {value.map((q, i) => (
        <div className="q-edit" key={i}>
          <div className="row" style={{ alignItems: 'center' }}>
            <b style={{ flex: 1 }}>Soru {i + 1}</b>
            <button type="button" className="btn ghost small-btn" style={{ flex: 'none' }} onClick={() => onChange(value.filter((_, j) => j !== i))}>
              Sil
            </button>
          </div>
          <input
            className="input"
            placeholder="Örn: Anne ile baba nerede tanıştı?"
            value={q.question}
            maxLength={160}
            onChange={(e) => set(i, { question: e.target.value })}
          />
          <p className="tiny muted" style={{ margin: '8px 0 0' }}>Doğru cevabın yanındaki daireyi işaretleyin:</p>
          {q.options.map((o, k) => (
            <label className="q-opt" key={k}>
              <input type="radio" name={`correct-${i}`} checked={q.correct === k} onChange={() => set(i, { correct: k })} aria-label={`${k + 1}. şık doğru`} />
              <input
                className="input"
                placeholder={`${'ABCD'[k]} şıkkı`}
                value={o}
                maxLength={70}
                onChange={(e) => set(i, { options: q.options.map((x, z) => (z === k ? e.target.value : x)) })}
              />
            </label>
          ))}
        </div>
      ))}
      {value.length < 10 && (
        <button type="button" className="btn white mt" onClick={() => onChange([...value, emptyQuestion()])}>
          ➕ Soru ekle
        </button>
      )}
      <p className="tiny muted mt">Oyunda 5 soru sorulur: önce sizin sorularınız (ilk 5), eksik kalırsa eğlenceli bebek soruları eklenir. Şıklar her misafire karışık sırada gösterilir.</p>
    </div>
  );
}

export function toLocalInput(iso: string | null): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 24 * 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function RevealPicker({
  mode,
  at,
  onChange,
}: {
  mode: 'instant' | 'scheduled';
  at: string; // datetime-local değeri
  onChange: (mode: 'instant' | 'scheduled', at: string) => void;
}) {
  return (
    <div className="stack">
      <label className={`choice${mode === 'instant' ? ' on' : ''}`}>
        <input type="radio" checked={mode === 'instant'} onChange={() => onChange('instant', at)} />
        <span>
          <b>Oyunu bitiren hemen öğrensin</b>
          <br />
          <span className="small muted">Kutu, 4. kilit açılınca hemen patlar.</span>
        </span>
      </label>
      <label className={`choice${mode === 'scheduled' ? ' on' : ''}`}>
        <input type="radio" checked={mode === 'scheduled'} onChange={() => onChange('scheduled', at)} />
        <span>
          <b>Belirli bir tarih/saatte açılsın</b>
          <br />
          <span className="small muted">Örn. parti saati. O zamana kadar oyunu bitirenler geri sayım görür.</span>
        </span>
      </label>
      {mode === 'scheduled' && (
        <label className="field">
          <span>Açılış zamanı</span>
          <input className="input" type="datetime-local" value={at} onChange={(e) => onChange('scheduled', e.target.value)} />
        </label>
      )}
    </div>
  );
}

/** Cinsiyet seçimi: seçilen değer ekranda kalıcı olarak gösterilmez. */
export function GenderPicker({ onPick, confirmText }: { onPick: (g: Gender) => void; confirmText?: string }) {
  const [pending, setPending] = useState<Gender | null>(null);
  return (
    <>
      <div className="guess-grid">
        <button type="button" className="guess-btn" onClick={() => setPending('K')}>
          <span className="em">💗</span>Kız
        </button>
        <button type="button" className="guess-btn" onClick={() => setPending('E')}>
          <span className="em">💙</span>Erkek
        </button>
      </div>
      {pending && (
        <Modal>
          <div className="em">{pending === 'K' ? '💗' : '💙'}</div>
          <h2>Emin misiniz?</h2>
          <p>
            <b>{pending === 'K' ? 'Kız' : 'Erkek'}</b> seçtiniz. {confirmText ?? 'Bu bilgi kilitlenecek ve bir daha ekranda gösterilmeyecek.'}
          </p>
          <div className="stack">
            <button
              className="btn"
              onClick={() => {
                onPick(pending);
                setPending(null);
              }}
            >
              Evet, eminim 🔒
            </button>
            <button className="btn white" onClick={() => setPending(null)}>
              Vazgeç
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function PinField({ value, onChange, label, autoFocus }: { value: string; onChange: (v: string) => void; label: string; autoFocus?: boolean }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        className="input pin-input"
        inputMode="numeric"
        pattern="[0-9]*"
        type="password"
        autoComplete="off"
        maxLength={6}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      />
    </label>
  );
}

export function shareLinks(name: string | null) {
  const link = `${window.location.origin}/`;
  const msg = `Bir sır var... 🎁\n${name ? `${name} için l` : 'L'}eylek sihirli bir kutu getirdi! Oyunu bitiren, bebeğin cinsiyetini öğreniyor. Sen de dene 👉 ${link}`;
  return { link, wa: `https://wa.me/?text=${encodeURIComponent(msg)}` };
}
