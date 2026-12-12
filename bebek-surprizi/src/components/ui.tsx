import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LockIcon } from './Art';
import { isMuted, onMuteChange, setMuted } from '../lib/sound';

export function SoundToggle() {
  const [muted, setM] = useState(isMuted());
  useEffect(() => {
    const off = onMuteChange(setM);
    return () => {
      off();
    };
  }, []);
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={() => setMuted(!muted)}
      aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
      title={muted ? 'Sesi aç' : 'Sesi kapat'}
    >
      {muted ? '🔇' : '🔊'}
    </button>
  );
}

/** Üstteki 4 kilit: açıldıkça renklenir. */
export function LockBar({ opened, current }: { opened: number; current?: number }) {
  return (
    <div className="lockbar" aria-label={`${opened} / 4 kilit açıldı`}>
      {[1, 2, 3, 4].map((n) => (
        <span key={n} className={`lk${n <= opened ? ' open' : ''}${n === current ? ' current' : ''}`}>
          <LockIcon open={n <= opened} size={26} />
        </span>
      ))}
    </div>
  );
}

export function TopBar({ opened, current, left }: { opened?: number; current?: number; left?: ReactNode }) {
  return (
    <div className="topbar">
      {left}
      {opened !== undefined && <LockBar opened={opened} current={current} />}
      <div className="spacer" />
      <SoundToggle />
    </div>
  );
}

export function Modal({ children }: { children: ReactNode }) {
  return createPortal(
    <div className="modal-back" role="dialog" aria-modal="true">
      <div className="modal">{children}</div>
    </div>,
    document.body,
  );
}

export function Spinner() {
  return <div className="spinner" role="status" aria-label="Yükleniyor" />;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="stack">
      <div className="err">{message}</div>
      {onRetry && (
        <button className="btn white" onClick={onRetry}>
          Tekrar dene
        </button>
      )}
    </div>
  );
}
