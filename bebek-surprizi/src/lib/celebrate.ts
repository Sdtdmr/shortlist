/**
 * Hafif konfeti + balon efekti (tek canvas, dış kütüphane yok).
 * Renkler parametre olarak gelir: pembe ve mavi versiyonlar tamamen aynı koddur.
 */
import { reducedMotion } from './motion';

interface Confetti {
  x: number; y: number; vx: number; vy: number;
  r: number; vr: number; w: number; h: number; c: string; round: boolean;
}
interface Balloon {
  x: number; y: number; vy: number; r: number; c: string; phase: number; sway: number;
}

export function celebrate(canvas: HTMLCanvasElement, colors: string[], opts: { duration?: number; balloons?: boolean } = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => undefined;
  const reduced = reducedMotion();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = window.innerWidth;
  const H = window.innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const pick = () => colors[Math.floor(Math.random() * colors.length)];
  const count = reduced ? 40 : Math.min(160, Math.round(W * 0.35));
  const confetti: Confetti[] = [];
  for (let i = 0; i < count; i++) {
    const fromLeft = i % 2 === 0;
    confetti.push({
      x: fromLeft ? -10 : W + 10,
      y: H * (0.55 + Math.random() * 0.3),
      vx: (fromLeft ? 1 : -1) * (180 + Math.random() * 380),
      vy: -(420 + Math.random() * 520),
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 12,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      c: pick(),
      round: Math.random() < 0.3,
    });
  }
  const balloons: Balloon[] = [];
  if (opts.balloons !== false) {
    const n = reduced ? 5 : 11;
    for (let i = 0; i < n; i++) {
      balloons.push({
        x: (W / n) * (i + 0.5) + (Math.random() - 0.5) * 30,
        y: H + 60 + Math.random() * H * 0.5,
        vy: 90 + Math.random() * 80,
        r: 22 + Math.random() * 14,
        c: pick(),
        phase: Math.random() * 6,
        sway: 10 + Math.random() * 18,
      });
    }
  }

  const duration = opts.duration ?? 7000;
  const start = performance.now();
  let last = start;
  let raf = 0;

  const frame = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    const t = now - start;
    ctx.clearRect(0, 0, W, H);

    for (const p of confetti) {
      p.vy += 900 * dt;
      p.vx *= 0.985;
      p.vy = Math.min(p.vy, 260);
      p.x += p.vx * dt + Math.sin((t + p.h * 100) / 300) * 0.6;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
      if (p.y > H + 20) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 1.3)) + 2);
      }
      ctx.restore();
    }

    for (const b of balloons) {
      b.y -= b.vy * dt;
      if (b.y < -b.r * 4) continue;
      const x = b.x + Math.sin(t / 700 + b.phase) * b.sway;
      ctx.strokeStyle = 'rgba(91,70,54,.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, b.y + b.r * 1.15);
      ctx.quadraticCurveTo(x + 8, b.y + b.r * 1.9, x - 4, b.y + b.r * 2.8);
      ctx.stroke();
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.ellipse(x, b.y, b.r * 0.86, b.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 5, b.y + b.r + 5);
      ctx.lineTo(x + 5, b.y + b.r + 5);
      ctx.lineTo(x, b.y + b.r - 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.beginPath();
      ctx.ellipse(x - b.r * 0.32, b.y - b.r * 0.38, b.r * 0.16, b.r * 0.26, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (t < duration) raf = requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, W, H);
  };
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, W, H);
  };
}
