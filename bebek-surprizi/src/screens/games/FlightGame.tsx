import { useEffect, useRef, useState } from 'react';
import { sfx } from '../../lib/sound';

interface Props {
  easy: boolean; // 3 başarısızlıktan sonra: daha geniş aralık, daha yavaş
  onWin: () => void;
  onFail: () => void;
}

const GOAL = 10;

interface Obstacle {
  x: number;
  gapTop: number;
  gapBot: number;
  star: boolean; // yıldız hâlâ orada mı
}

/** Canvas üzerinde yumuşak fizikli leylek uçuşu. Dış kütüphane yok. */
export function FlightGame({ easy, onWin, onFail }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flapRef = useRef<() => void>(() => undefined);
  const [stars, setStars] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let W = 0, H = 0, S = 1;
    let raf = 0;
    let running = true;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      S = H / 600;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // ─── durum ───
    const birdX = () => W * 0.28;
    let y = H * 0.45;
    let vy = 0;
    let isStarted = false;
    let collected = 0;
    let elapsed = 0;
    let sinceSpawn = 99;
    let wing = 0; // kanat çırpma animasyonu
    let lastGapCenter = H * 0.5;
    const obstacles: Obstacle[] = [];
    interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: 'feather' | 'spark'; r: number; rot: number }
    const particles: Particle[] = [];
    let hillOffset = 0;
    const far = [0.1, 0.45, 0.8].map((f, i) => ({ x: W * f, y: H * (0.12 + i * 0.09), s: 0.6 + i * 0.15 }));

    const GRAV = (easy ? 720 : 860) * S;
    const FLAP = (easy ? -300 : -330) * S;
    const MAX_FALL = 420 * S;
    const R = 20 * S;
    const COL_W = 74 * S;
    const GROUND = 34 * S;
    const gapH = () => H * (easy ? 0.46 : 0.36);
    const speed = () => (easy ? 115 : 120 + Math.min(55, collected * 6)) * S;
    const SPAWN_EVERY = easy ? 2.3 : 2.0;

    flapRef.current = () => {
      if (!running) return;
      if (!isStarted) {
        isStarted = true;
        setStarted(true);
      }
      vy = FLAP;
      wing = 1;
      sfx.flap();
      if (particles.length < 40) {
        for (let k = 0; k < 2; k++) {
          particles.push({ x: birdX() - 10 * S, y: y, vx: (-60 - Math.random() * 60) * S, vy: (20 + Math.random() * 40) * S, life: 0, max: 0.9, kind: 'feather', r: 5 * S, rot: Math.random() * 3 });
        }
      }
    };

    const spawn = () => {
      const g = gapH();
      const margin = H * 0.08;
      let c = lastGapCenter + (Math.random() - 0.5) * H * 0.5;
      c = Math.max(margin + g / 2, Math.min(H - GROUND - margin - g / 2, c));
      lastGapCenter = c;
      obstacles.push({ x: W + 10, gapTop: c - g / 2, gapBot: c + g / 2, star: true });
    };

    // ─── çizim yardımcıları ───
    const puff = (cx: number, cy: number, r: number) => {
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    };
    const drawColumn = (x: number, top: number, bottom: number, edgeAtBottom: boolean) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#E8DCCB';
      ctx.lineWidth = 3 * S;
      const w = COL_W;
      ctx.beginPath();
      ctx.rect(x, top, w, bottom - top);
      const edgeY = edgeAtBottom ? bottom : top;
      const k = edgeAtBottom ? -1 : 1;
      puff(x + w * 0.2, edgeY + k * 4 * S, 16 * S);
      puff(x + w * 0.55, edgeY - k * 2 * S, 20 * S);
      puff(x + w * 0.85, edgeY + k * 6 * S, 14 * S);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(x + 1.5 * S, top + (edgeAtBottom ? 0 : 14 * S), w - 3 * S, bottom - top - 14 * S);
    };
    const drawStar = (cx: number, cy: number, r: number, t: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(t * 3) * 0.2);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const rr = i % 2 === 0 ? r : r * 0.48;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = '#FFD24D';
      ctx.strokeStyle = '#D9A12A';
      ctx.lineWidth = 2.5 * S;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    const drawBird = (x: number, yy: number) => {
      const tilt = Math.max(-0.45, Math.min(0.6, vy / (600 * S)));
      ctx.save();
      ctx.translate(x, yy);
      ctx.rotate(tilt);
      ctx.scale(S, S);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#5B4636';
      ctx.lineJoin = ctx.lineCap = 'round';
      // bacaklar
      ctx.strokeStyle = '#F08A4B';
      ctx.beginPath();
      ctx.moveTo(-14, 10); ctx.lineTo(-40, 18);
      ctx.moveTo(-10, 12); ctx.lineTo(-36, 24);
      ctx.stroke();
      ctx.strokeStyle = '#5B4636';
      // kuyruk
      ctx.fillStyle = '#3E3530';
      ctx.beginPath();
      ctx.moveTo(-22, -4); ctx.lineTo(-38, -8); ctx.lineTo(-34, 4); ctx.lineTo(-22, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // gövde
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 14, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // boyun + baş
      ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(20, -4); ctx.quadraticCurveTo(30, -10, 34, -18); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(20, -4); ctx.quadraticCurveTo(30, -10, 34, -18); ctx.stroke();
      ctx.strokeStyle = '#5B4636'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(37, -21, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5B4636';
      ctx.beginPath(); ctx.arc(40, -23, 1.6, 0, Math.PI * 2); ctx.fill();
      // gaga
      ctx.fillStyle = '#F7A24B';
      ctx.beginPath(); ctx.moveTo(44, -23); ctx.lineTo(62, -15); ctx.lineTo(44, -18); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // bohça
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(59, -16); ctx.lineTo(55, 2); ctx.stroke();
      ctx.fillStyle = '#FFF3DC';
      ctx.beginPath(); ctx.arc(55, 12, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#9FDCC4'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(46, 10); ctx.quadraticCurveTo(55, 15, 64, 10); ctx.stroke();
      // kanat (çırpınca açılır)
      ctx.strokeStyle = '#5B4636'; ctx.lineWidth = 3;
      const lift = -18 - wing * 18;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-8, -6); ctx.quadraticCurveTo(-2, lift, 16, lift - 4); ctx.quadraticCurveTo(12, -8, 10, -4); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3E3530';
      ctx.beginPath();
      ctx.moveTo(16, lift - 4); ctx.quadraticCurveTo(8, lift + 2, 4, lift + 8); ctx.lineTo(12, lift + 6); ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const finish = (won: boolean) => {
      running = false;
      if (won) {
        sfx.match();
        window.setTimeout(onWin, 400);
      } else {
        sfx.fail();
        window.setTimeout(onFail, 500);
      }
    };

    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      elapsed += dt;

      if (running && isStarted) {
        // Geliştirme ortamında uçtan uca test için otomatik pilot.
        if (import.meta.env.DEV && (window as unknown as { __autopilot?: boolean }).__autopilot) {
          const next = obstacles.find((o) => o.x + COL_W > birdX() - R);
          const target = next ? (next.gapTop + next.gapBot) / 2 + 12 * S : H * 0.5;
          if (y > target && vy > -40 * S) flapRef.current();
        }
        vy = Math.min(MAX_FALL, vy + GRAV * dt);
        y += vy * dt;
        wing = Math.max(0, wing - dt * 4);
        if (y < R) { y = R; vy = Math.max(vy, 0); }

        sinceSpawn += dt;
        if (sinceSpawn >= SPAWN_EVERY) { sinceSpawn = 0; spawn(); }
        const sp = speed();
        for (const o of obstacles) o.x -= sp * dt;
        while (obstacles.length && obstacles[0].x < -COL_W - 20) obstacles.shift();

        const bx = birdX();
        const hr = R * 0.72; // affedici çarpışma kutusu
        for (const o of obstacles) {
          if (bx + hr > o.x + 6 * S && bx - hr < o.x + COL_W - 6 * S && (y - hr < o.gapTop || y + hr > o.gapBot)) {
            finish(false);
            break;
          }
          const sx = o.x + COL_W / 2;
          const sy = (o.gapTop + o.gapBot) / 2;
          if (o.star && Math.hypot(bx - sx, y - sy) < R + 18 * S) {
            o.star = false;
            for (let k = 0; k < 10; k++) {
              const a = (Math.PI * 2 * k) / 10;
              particles.push({ x: sx, y: sy, vx: Math.cos(a) * 140 * S, vy: Math.sin(a) * 140 * S, life: 0, max: 0.5, kind: 'spark', r: 4 * S, rot: 0 });
            }
            collected++;
            setStars(collected);
            sfx.star();
            if (collected >= GOAL) finish(true);
          }
        }
        if (running && y > H - GROUND - R * 0.6) finish(false);
      } else if (!isStarted) {
        y = H * 0.45 + Math.sin(elapsed * 3) * 8 * S; // başlamadan önce süzülme
        wing = (Math.sin(elapsed * 6) + 1) / 2;
      }

      // ─── çiz ───
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#FFF3D6');
      sky.addColorStop(1, '#E7F6EE');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      // güneş
      ctx.fillStyle = 'rgba(255,226,122,.35)';
      ctx.beginPath();
      ctx.arc(W - 50 * S, 70 * S, 52 * S, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE27A';
      ctx.beginPath();
      ctx.arc(W - 50 * S, 70 * S, 32 * S, 0, Math.PI * 2);
      ctx.fill();
      // parallaks tepeler
      if (isStarted && running) hillOffset += speed() * dt;
      const hills = (factor: number, base: number, amp: number, period: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let hx = 0; hx <= W + 20; hx += 16) {
          ctx.lineTo(hx, H - base - Math.sin((hx + hillOffset * factor) / period) * amp - Math.sin((hx + hillOffset * factor) / (period * 0.43)) * amp * 0.35);
        }
        ctx.lineTo(W, H);
        ctx.fill();
      };
      hills(0.12, 120 * S, 26 * S, 120 * S, '#E3F4EA');
      hills(0.3, 70 * S, 20 * S, 90 * S, '#D2EFE0');
      // uzak bulutlar
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      for (const c of far) {
        c.x -= 12 * S * c.s * dt * (isStarted ? 1 : 0.4);
        if (c.x < -80 * S) c.x = W + 40 * S;
        ctx.beginPath();
        puff(c.x, c.y, 18 * S * c.s);
        puff(c.x + 20 * S * c.s, c.y - 8 * S * c.s, 22 * S * c.s);
        puff(c.x + 44 * S * c.s, c.y, 16 * S * c.s);
        ctx.fill();
      }
      for (const o of obstacles) {
        drawColumn(o.x, -30 * S, o.gapTop, true);
        drawColumn(o.x, o.gapBot, H + 30 * S, false);
        if (o.star) drawStar(o.x + COL_W / 2, (o.gapTop + o.gapBot) / 2, 15 * S, elapsed);
      }
      // çimen
      ctx.fillStyle = '#BFE8D5';
      ctx.fillRect(0, H - GROUND, W, GROUND);
      ctx.fillStyle = '#A8DCC4';
      for (let gx = ((-elapsed * speed()) % (24 * S)); gx < W; gx += 24 * S) {
        ctx.beginPath();
        ctx.arc(gx, H - GROUND, 10 * S, Math.PI, 0);
        ctx.fill();
      }
      // tüyler ve parıltılar
      for (let k = particles.length - 1; k >= 0; k--) {
        const pt = particles[k];
        pt.life += dt;
        if (pt.life >= pt.max) { particles.splice(k, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot += dt * 5;
        const a = 1 - pt.life / pt.max;
        ctx.globalAlpha = a;
        if (pt.kind === 'feather') {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#D9CBB6';
          ctx.lineWidth = 1.2 * S;
          ctx.beginPath();
          ctx.ellipse(0, 0, pt.r * 1.6, pt.r * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = '#FFD24D';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r * a + 1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      drawBird(birdX(), y);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        flapRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="flight"
      onPointerDown={(e) => {
        e.preventDefault();
        flapRef.current();
      }}
    >
      <canvas ref={canvasRef} aria-label="Leylek uçuşu oyunu: zıplamak için dokun" />
      <div className="flight-hud">
        <span className="pill flight-stars" aria-label={`${stars} / ${GOAL} yıldız`}>
          {Array.from({ length: GOAL }, (_, i) => (
            <span key={i} className={i < stars ? 'on' : ''}>⭐</span>
          ))}
        </span>
        {easy && <span className="pill">🪶 Kolay mod</span>}
      </div>
      {!started && (
        <div className="flight-overlay">
          <div className="bubble">👆 Dokun ve uçur!</div>
        </div>
      )}
    </div>
  );
}
