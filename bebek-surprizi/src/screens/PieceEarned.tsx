import { useEffect } from 'react';
import { MagicBox } from '../components/Art';
import { TopBar } from '../components/ui';
import { sfx } from '../lib/sound';
import { vibrate } from '../lib/motion';
import type { Sym } from '../lib/types';

export function PieceEarned({ lock, piece, onNext }: { lock: number; piece: Sym; onNext: () => void }) {
  useEffect(() => {
    sfx.unlock();
    vibrate(50);
  }, []);
  const teaser = [
    'Kutu hafifçe kıpırdadı… İçeriden bir ışık sızıyor! ✨',
    'Kutu bu sefer daha çok sallandı! Işık güçleniyor… 🌟',
    'Kutunun kapağı aralanmak üzere! Son bir kilit kaldı… 👀',
  ][lock - 1];
  return (
    <div className="screen center">
      <TopBar opened={lock} />
      <div className="click-text mt">Klik! 🔓</div>
      <h2>{lock}. kilit açıldı!</h2>
      <div className="box-wrap">
        <MagicBox light={lock} className="wiggle" />
      </div>
      <p>{teaser}</p>
      <div className="card soft" style={{ width: '100%' }}>
        <p className="muted small" style={{ marginBottom: 4 }}>Şifre parçası kazandın:</p>
        <div className="piece-big">{piece.e}</div>
        <p style={{ margin: '6px 0 0', fontWeight: 800 }}>{piece.label}</p>
        <p className="small muted" style={{ margin: '4px 0 0' }}>Bu parçayı unutma, son kilitte lazım olacak!</p>
      </div>
      <div className="grow" />
      <button className="btn mt" onClick={onNext}>
        Sonraki kilide geç →
      </button>
    </div>
  );
}
