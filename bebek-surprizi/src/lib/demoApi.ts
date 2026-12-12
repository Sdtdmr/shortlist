/**
 * Sunucusuz derlemeler için (demo test linki ve GitHub Pages sürümü): /api/* isteklerini tarayıcıda yanıtlar.
 * Demo: gerçek cinsiyet yoktur, açılış nötr önizlemedir.
 * Static: ayarlar ve şifreli cinsiyet paylaşım linkinde (#k=...) taşınır.
 * Sunuculu gerçek sitede bu dosya pakete hiç girmez.
 */
import { checkCode, pieceForLock, quizAnswer, quizView, riddleFor } from '../../server/game';
import { readConfig, revealGender } from './staticConfig';

interface Tok {
  g: string;
  d: 0 | 1;
  q: 'K' | 'E';
  l: number;
  qf: number;
  qa?: number;
  qm?: number;
  qc?: number;
  cf: number;
}

const enc = (t: Tok) =>
  btoa(JSON.stringify(t)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '.demo';
const dec = (s: unknown): Tok | null => {
  try {
    const b = String(s).split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(b));
  } catch {
    return null;
  }
};
const bit = (n: number) => 1 << (n - 1);
const before = (t: Tok, n: number) => (t.l & (bit(n) - 1)) === bit(n) - 1;

const STATIC = import.meta.env.MODE === 'static';

async function handle(path: string, b: Record<string, unknown>): Promise<[number, unknown]> {
  const cfg = STATIC ? readConfig() : null;
  if (path === '/api/state')
    return [200, { configured: !!cfg, name: cfg?.n ?? null, revealMode: cfg?.r ? 'scheduled' : 'instant', revealAt: cfg?.r ?? null, now: Date.now() }];
  if (path === '/api/parent') return [503, { error: 'Ebeveyn paneli bu sürümde yok.' }];

  if (path === '/api/game' && b.action === 'start') {
    const g = Math.random().toString(36).slice(2);
    const demo = !STATIC || b.demo === true || !cfg;
    return [200, { token: enc({ g, d: demo ? 1 : 0, q: b.guess === 'E' ? 'E' : 'K', l: 0, qf: 0, cf: 0 }) }];
  }
  const t = dec(b.token);
  if (!t) return [401, { error: 'Oturum geçersiz.', code: 'bad_token' }];

  if (path === '/api/reveal') {
    if (t.l !== 15) return [403, { error: 'Kutunun tüm kilitleri henüz açılmadı. 🔒' }];
    if (t.d || !cfg) return [200, { status: 'demo' }];
    if (cfg.r && Date.now() < Date.parse(cfg.r)) return [200, { status: 'wait', revealAt: cfg.r, now: Date.now() }];
    const gender = await revealGender(cfg);
    if (!gender) return [500, { error: 'Sır okunamadı: link eksik kopyalanmış olabilir. Linki anne-babadan tekrar iste. 🙈' }];
    return [200, { status: 'revealed', gender, guess: t.q, correct: t.q === gender, stats: null }];
  }

  switch (b.action) {
    case 'complete': {
      const lock = b.lock as 1 | 2;
      if (!before(t, lock)) return [403, { error: 'Önce önceki kilidi aç.' }];
      return [200, { token: enc({ ...t, l: t.l | bit(lock) }), piece: pieceForLock(t.g, lock) }];
    }
    case 'quiz':
      return [200, quizView(t.g, [], t)];
    case 'quiz-answer': {
      const r = quizAnswer(t.g, [], t, b.index, b.choice);
      if ('error' in r) return [400, { error: r.error }];
      let next: Tok = { ...t, ...r.next };
      if (r.done?.passed) next = { ...next, l: next.l | bit(3) };
      return [200, {
        correct: r.correct,
        correctIndex: r.correctIndex,
        token: enc(next),
        done: r.done && { ...r.done, piece: r.done.passed ? pieceForLock(t.g, 3) : undefined, hintUnlocked: !r.done.passed && next.qf === 3 },
      }];
    }
    case 'riddle':
      return [200, riddleFor(t.g, t.cf)];
    case 'code-submit': {
      if (checkCode(t.g, b.code)) return [200, { ok: true, token: enc({ ...t, l: 15 }) }];
      const next = { ...t, cf: t.cf + 1 };
      return [200, { ok: false, token: enc(next), hintUnlocked: next.cf === 3 || next.cf === 6 }];
    }
  }
  return [400, { error: 'unknown_action' }];
}

export function installDemoApi() {
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const m = url.match(/\/api\/(state|game|reveal|parent)\b/);
    if (!m) return real(input, init);
    let body: Record<string, unknown> = {};
    try {
      body = init?.body ? JSON.parse(String(init.body)) : {};
    } catch {
      /* boş */
    }
    await new Promise((r) => setTimeout(r, 120)); // ağ hissi
    const [status, data] = await handle(`/api/${m[1]}`, body);
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  };
}
