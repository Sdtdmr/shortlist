/**
 * Dosyasız ses efektleri (Web Audio ile sentezlenir → indirme yok).
 * Varsayılan: SESSİZ. Tercih localStorage'da tutulur.
 */
import { load, save } from './storage';

type Listener = (muted: boolean) => void;

let muted = load<boolean>('bs.muted') ?? true;
let ctx: AudioContext | null = null;
const listeners = new Set<Listener>();

function audio(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, opts: { type?: OscillatorType; at?: number; gain?: number; slide?: number } = {}) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + (opts.at ?? 0);
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.slide) osc.frequency.exponentialRampToValueAtTime(opts.slide, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.12, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  tap: () => tone(660, 0.07, { type: 'triangle', gain: 0.06 }),
  flip: () => tone(520, 0.09, { type: 'triangle', gain: 0.07, slide: 780 }),
  match: () => {
    tone(784, 0.12, { type: 'triangle' });
    tone(1046, 0.16, { type: 'triangle', at: 0.08 });
  },
  star: () => tone(1175, 0.12, { type: 'sine', gain: 0.08, slide: 1568 }),
  flap: () => tone(330, 0.06, { type: 'sine', gain: 0.05, slide: 440 }),
  fail: () => {
    tone(392, 0.18, { type: 'triangle' });
    tone(311, 0.26, { type: 'triangle', at: 0.15 });
  },
  unlock: () => {
    tone(1400, 0.04, { type: 'square', gain: 0.05 });
    tone(523, 0.12, { type: 'triangle', at: 0.06 });
    tone(784, 0.18, { type: 'triangle', at: 0.14 });
  },
  pop: () => {
    tone(180, 0.08, { type: 'square', gain: 0.07, slide: 60 });
    tone(1200, 0.05, { type: 'triangle', gain: 0.05, at: 0.01, slide: 400 });
  },
  tick: () => tone(880, 0.05, { type: 'square', gain: 0.04 }),
  fanfare: () => {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, { type: 'triangle', at: i * 0.11, gain: 0.12 }));
    tone(1318, 0.6, { type: 'triangle', at: 0.48, gain: 0.12 });
    tone(784, 0.6, { type: 'sine', at: 0.48, gain: 0.08 });
  },
};

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  save('bs.muted', m);
  if (!m) sfx.tap();
  listeners.forEach((l) => l(m));
}

export function onMuteChange(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}
