import { useEffect } from 'react';
import { Burst, MagicBox } from '../components/Art';
import { TopBar } from '../components/ui';
import { sfx } from '../lib/sound';
import { vibrate } from '../lib/motion';
import type { Sym } from '../lib/types';

export function PieceEarned({ lock, piece, pieces, onNext }: { lock: number; piece: Sym; pieces: Sym[]; onNext: () => void }) {
  useEffect(() => {
    const t1 = window.setTimeout(() => {
      sfx.unlock();
      vibrate(50);
    }, 350);
    const t2 = window.setTimeout(() => sfx.star(), 1600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);
  const teaser = [
    'Kutu hafifçe kıpırdadı… İçeriden bir ışık sızıyor! ✨',
    'Kutu bu sefer daha çok sallandı! Işık güçleniyor… 🌟',
    'Kutunun kapağı aralanmak üzere! Son bir kilit kaldı… 👀',
  ][lock - 1];
  return (
    <div className="screen center">
      <TopBar opened={lock} />
      <div className="click-text delay-in d1">Klik! 🔓</div>
      <h2 className="delay-in d1">{lock}. kilit açıldı!</h2>
      <div className="unlock-stage">
        <MagicBox light={lock} openingLock={lock} highlightNext />
        <Burst colors={['#FFE27A', '#FFFFFF', '#9FDCC4', '#FFB38A']} count={16} distance={110} />
        <div className="piece-fly">{piece.e}</div>
      </div>
      <p className="delay-in d2">{teaser}</p>
      <div className="card soft delay-in d2" style={{ width: '100%' }}>
        <p className="muted small" style={{ marginBottom: 4 }}>Şifre parçası kazandın:</p>
        <div className="piece-big">{piece.e}</div>
        <p style={{ margin: '6px 0 4px', fontWeight: 800 }}>{piece.label}</p>
        <div className="inv-row">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`inv-slot${pieces[i] ? ' got' : ''}`}>{pieces[i]?.e ?? '?'}</span>
          ))}
        </div>
        <p className="small muted" style={{ margin: '4px 0 0' }}>Bu parçaları unutma, son kilitte lazım olacak!</p>
      </div>
      <div className="grow" />
      <button className="btn cta mt delay-in d3" onClick={onNext}>
        Sonraki kilide geç →
      </button>
    </div>
  );
}
