/**
 * SADECE test linki (demo derlemesi) için: /api/* isteklerini tarayıcıda yanıtlar.
 * Gerçek cinsiyet yoktur; açılış her zaman nötr önizlemedir. Gerçek sitede bu dosya pakete girmez.
 */
import { checkCode, pieceForLock, QUIZ_PASS, quizFor, quizHint, riddleFor } from '../../server/game';

interface Tok {
  g: string;
  d: 1;
  q: 'K' | 'E';
  l: number;
  qf: number;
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

function handle(path: string, b: Record<string, unknown>): [number, unknown] {
  if (path === '/api/state') return [200, { configured: false, name: null, revealMode: 'instant', revealAt: null, now: Date.now() }];
  if (path === '/api/parent') return [503, { error: 'Ebeveyn paneli bu test linkinde kapalı; gerçek sitede çalışır.' }];

  if (path === '/api/game' && b.action === 'start') {
    const g = Math.random().toString(36).slice(2);
    return [200, { token: enc({ g, d: 1, q: b.guess === 'E' ? 'E' : 'K', l: 0, qf: 0, cf: 0 }) }];
  }
  const t = dec(b.token);
  if (!t) return [401, { error: 'Oturum geçersiz.', code: 'bad_token' }];

  if (path === '/api/reveal') return t.l === 15 ? [200, { status: 'demo' }] : [403, { error: 'Kilitler açılmadı.' }];

  switch (b.action) {
    case 'complete': {
      const lock = b.lock as 1 | 2;
      if (!before(t, lock)) return [403, { error: 'Önce önceki kilidi aç.' }];
      return [200, { token: enc({ ...t, l: t.l | bit(lock) }), piece: pieceForLock(t.g, lock) }];
    }
    case 'quiz': {
      const qs = quizFor(t.g, []);
      return [200, { questions: qs.map(({ id, q, options }) => ({ id, q, options })), hint: t.qf >= 3 ? quizHint(t.g, qs) : null, fails: t.qf }];
    }
    case 'quiz-submit': {
      const qs = quizFor(t.g, []);
      const a = (b.answers ?? {}) as Record<string, number>;
      const score = qs.reduce((n, q) => n + (a[q.id] === q.correct ? 1 : 0), 0);
      if (score >= QUIZ_PASS) return [200, { ok: true, score, token: enc({ ...t, l: t.l | bit(3) }), piece: pieceForLock(t.g, 3) }];
      const next = { ...t, qf: t.qf + 1 };
      return [200, { ok: false, score, token: enc(next), hintUnlocked: next.qf >= 3 }];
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
    const [status, data] = handle(`/api/${m[1]}`, body);
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  };
}
