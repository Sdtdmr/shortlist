/**
 * Tüm API mantığı. api/*.ts dosyaları bu fonksiyonları çağıran ince sarmalayıcılardır.
 *
 * GİZLİLİK KURALLARI
 *  - Cinsiyet yalnızca handleReveal içinde, 4 kilidin imzalı jetonu VE açıklanma
 *    saati geçmişse çözülür ve döndürülür.
 *  - Ebeveyn paneli dahil hiçbir başka yanıt cinsiyeti içermez.
 *  - Cinsiyet asla loglanmaz.
 */
import { randomUUID } from 'node:crypto';
import { EVENT_ID } from './config.js';
import {
  decryptGender,
  encryptGender,
  hashPin,
  isGender,
  signToken,
  verifyPin,
  verifyToken,
  type Gender,
} from './crypto.js';
import { checkCode, pieceForLock, QUIZ_PASS, quizFor, quizHint, riddleFor } from './game.js';
import { store, type EventRow, type QuestionRow } from './store.js';

export interface Ctx {
  method: string;
  body: Record<string, unknown>;
}
export interface Result {
  status: number;
  body: unknown;
}

const ok = (body: unknown): Result => ({ status: 200, body });
const fail = (status: number, error: string, extra: Record<string, unknown> = {}): Result => ({
  status,
  body: { error, ...extra },
});

const isConfigured = (ev: EventRow | null): ev is EventRow => !!(ev && ev.gender_enc && ev.pin_hash);

function cleanText(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return v
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/* ═════════════════════════════ /api/state ═════════════════════════════ */
export async function handleState(): Promise<Result> {
  const ev = await store().getEvent(EVENT_ID);
  return ok({
    configured: isConfigured(ev),
    name: ev?.display_name ?? null,
    revealMode: ev?.reveal_mode ?? 'instant',
    revealAt: ev?.reveal_at ?? null,
    now: Date.now(),
  });
}

/* ═════════════════════════════ /api/game ═════════════════════════════ */
interface GuestToken {
  t: 'g';
  v: 1;
  e: string; // event id
  g: string; // guest id
  d: 0 | 1; // demo (önizleme) mi?
  q: Gender; // misafirin tahmini
  l: number; // açılan kilitler (bit maskesi: 1,2,4,8)
  s: number; // son kilidin açıldığı an (ms) = şimdiki bölümün başlangıcı
  qf: number; // yarışma hata sayısı
  cf: number; // şifre hata sayısı
}

const ALL_LOCKS = 0b1111;
const bit = (lock: number) => 1 << (lock - 1);
const hasLocksBefore = (t: GuestToken, lock: number) => (t.l & (bit(lock) - 1)) === bit(lock) - 1;

/** Kilit başına en kısa makul süre: kestirmeden jeton toplamayı zorlaştırır. */
const MIN_MS: Record<1 | 2, number> = { 1: 6_000, 2: 12_000 };

function readGuest(raw: unknown): GuestToken | null {
  const t = verifyToken<GuestToken>(raw);
  if (!t || t.t !== 'g' || t.v !== 1 || t.e !== EVENT_ID) return null;
  return t;
}
const issue = (t: GuestToken) => signToken(t);

export async function handleGame(ctx: Ctx): Promise<Result> {
  if (ctx.method !== 'POST') return fail(405, 'method_not_allowed');
  const b = ctx.body;
  const action = b.action;

  if (action === 'start') {
    const demo = b.demo === true;
    if (!isGender(b.guess)) return fail(400, 'Lütfen bir tahmin seç.');
    const name = cleanText(b.name, 40) || 'Gizemli Misafir';
    const id = randomUUID();
    if (!demo) {
      const ev = await store().getEvent(EVENT_ID);
      if (!isConfigured(ev)) return fail(409, 'not_configured');
      await store().insertGuest({
        id,
        event_id: EVENT_ID,
        name,
        guess: b.guess,
        started_at: new Date().toISOString(),
        finished_at: null,
        revealed_at: null,
      });
    }
    const token = issue({ t: 'g', v: 1, e: EVENT_ID, g: id, d: demo ? 1 : 0, q: b.guess, l: 0, s: Date.now(), qf: 0, cf: 0 });
    return ok({ token });
  }

  const tok = readGuest(b.token);
  if (!tok) return fail(401, 'Oyun oturumu geçersiz. Baştan başlaman gerekiyor.', { code: 'bad_token' });

  if (action === 'complete') {
    const lock = b.lock;
    if (lock !== 1 && lock !== 2) return fail(400, 'bad_lock');
    if (!hasLocksBefore(tok, lock)) return fail(403, 'Önce önceki kilidi açmalısın.');
    if (tok.l & bit(lock)) return ok({ token: issue(tok), piece: pieceForLock(tok.g, lock) }); // tekrar gönderim
    if (Date.now() - tok.s < MIN_MS[lock]) {
      return fail(429, 'Vay, bu fazla hızlıydı! 🐢 Bir kez daha, gerçekten oyna.', { code: 'too_fast' });
    }
    const next = { ...tok, l: tok.l | bit(lock), s: Date.now() };
    return ok({ token: issue(next), piece: pieceForLock(tok.g, lock) });
  }

  if (action === 'quiz' || action === 'quiz-submit') {
    if (!hasLocksBefore(tok, 3)) return fail(403, 'Önce önceki kilitleri açmalısın.');
    const custom = await store().listQuestions(EVENT_ID);
    const questions = quizFor(tok.g, custom);

    if (action === 'quiz') {
      return ok({
        questions: questions.map(({ id, q, options }) => ({ id, q, options })),
        hint: tok.qf >= 3 ? quizHint(tok.g, questions) : null,
        fails: tok.qf,
      });
    }

    if (tok.l & bit(3)) return ok({ ok: true, score: 5, token: issue(tok), piece: pieceForLock(tok.g, 3) });
    const answers = (b.answers ?? {}) as Record<string, unknown>;
    const score = questions.reduce((n, q) => n + (answers[q.id] === q.correct ? 1 : 0), 0);
    if (score >= QUIZ_PASS) {
      const next = { ...tok, l: tok.l | bit(3), s: Date.now() };
      return ok({ ok: true, score, token: issue(next), piece: pieceForLock(tok.g, 3) });
    }
    const next = { ...tok, qf: tok.qf + 1 };
    return ok({ ok: false, score, token: issue(next), hintUnlocked: next.qf >= 3 });
  }

  if (action === 'riddle' || action === 'code-submit') {
    if (!hasLocksBefore(tok, 4)) return fail(403, 'Önce önceki kilitleri açmalısın.');
    if (action === 'riddle') return ok(riddleFor(tok.g, tok.cf));

    if (tok.l === ALL_LOCKS) return ok({ ok: true, token: issue(tok) });
    if (checkCode(tok.g, b.code)) {
      const next = { ...tok, l: ALL_LOCKS, s: Date.now() };
      if (!tok.d) {
        await store().updateGuest(tok.g, { finished_at: new Date().toISOString() }).catch(() => undefined);
      }
      return ok({ ok: true, token: issue(next) });
    }
    const next = { ...tok, cf: tok.cf + 1 };
    return ok({ ok: false, token: issue(next), hintUnlocked: next.cf === 3 || next.cf === 6 });
  }

  return fail(400, 'unknown_action');
}

/* ═════════════════════════════ /api/reveal ═════════════════════════════ */
export async function handleReveal(ctx: Ctx): Promise<Result> {
  if (ctx.method !== 'POST') return fail(405, 'method_not_allowed');
  const tok = readGuest(ctx.body.token);
  if (!tok) return fail(401, 'Oyun oturumu geçersiz.', { code: 'bad_token' });
  if (tok.l !== ALL_LOCKS) return fail(403, 'Kutunun tüm kilitleri henüz açılmadı. 🔒');

  if (tok.d) return ok({ status: 'demo' });

  const ev = await store().getEvent(EVENT_ID);
  if (!isConfigured(ev)) return fail(409, 'not_configured');

  const now = Date.now();
  if (ev.reveal_mode === 'scheduled' && ev.reveal_at) {
    const at = Date.parse(ev.reveal_at);
    if (Number.isFinite(at) && now < at) return ok({ status: 'wait', revealAt: ev.reveal_at, now });
  }

  const gender = decryptGender(ev.gender_enc, EVENT_ID);
  if (!gender) return fail(500, 'Sır şu an okunamadı. Anne-babaya haber ver! 🙈');

  const guests = await store().listGuests(EVENT_ID);
  const K = guests.filter((g) => g.guess === 'K').length;
  const E = guests.filter((g) => g.guess === 'E').length;
  await store().updateGuest(tok.g, { revealed_at: new Date().toISOString() }).catch(() => undefined);

  return ok({ status: 'revealed', gender, guess: tok.q, correct: tok.q === gender, stats: { K, E, total: K + E } });
}

/* ═════════════════════════════ /api/parent ═════════════════════════════ */
interface ParentToken {
  t: 'p';
  e: string;
  sv: number;
  exp: number;
}

const PIN_RE = /^\d{4,6}$/;
const MAX_FAILS = 5;
const LOCK_MS = 10 * 60_000;
const SESSION_MS = 12 * 60 * 60_000;

type PinCheck = { ok: true } | { ok: false; result: Result };

async function checkPin(ev: EventRow, pin: unknown): Promise<PinCheck> {
  const now = Date.now();
  const lockedUntil = ev.pin_locked_until ? Date.parse(ev.pin_locked_until) : 0;
  if (lockedUntil > now) {
    return {
      ok: false,
      result: fail(423, 'Çok fazla hatalı deneme. Lütfen biraz bekleyin.', { code: 'locked', retryAfterMs: lockedUntil - now }),
    };
  }
  const good = typeof pin === 'string' && PIN_RE.test(pin) && (await verifyPin(pin, ev.pin_hash));
  if (good) {
    if (ev.pin_fail_count) await store().updateEvent(ev.id, { pin_fail_count: 0, pin_locked_until: null });
    return { ok: true };
  }
  const fails = (ev.pin_fail_count || 0) + 1;
  if (fails >= MAX_FAILS) {
    await store().updateEvent(ev.id, { pin_fail_count: 0, pin_locked_until: new Date(now + LOCK_MS).toISOString() });
    return {
      ok: false,
      result: fail(423, '5 hatalı deneme: panel 10 dakika kilitlendi.', { code: 'locked', retryAfterMs: LOCK_MS }),
    };
  }
  await store().updateEvent(ev.id, { pin_fail_count: fails });
  return { ok: false, result: fail(401, 'PIN hatalı.', { code: 'bad_pin', attemptsLeft: MAX_FAILS - fails }) };
}

function sessionFor(ev: EventRow) {
  return signToken({ t: 'p', e: ev.id, sv: ev.session_version, exp: Date.now() + SESSION_MS } satisfies ParentToken);
}

function validSession(raw: unknown, ev: EventRow | null): ev is EventRow {
  const t = verifyToken<ParentToken>(raw);
  return !!(ev && t && t.t === 'p' && t.e === ev.id && t.sv === ev.session_version && t.exp > Date.now());
}

type QuestionInput = { question: string; options: string[]; correct: number };

function parseQuestions(v: unknown): QuestionInput[] | null {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > 10) return null;
  const out: QuestionInput[] = [];
  for (const raw of v) {
    if (!raw || typeof raw !== 'object') return null;
    const r = raw as Record<string, unknown>;
    const question = cleanText(r.question, 160);
    const options = Array.isArray(r.options) ? r.options.map((o) => cleanText(o, 70)) : [];
    const correct = r.correct;
    if (!question || options.length !== 4 || options.some((o) => !o)) return null;
    if (new Set(options.map((o) => o.toLocaleLowerCase('tr'))).size !== 4) return null;
    if (correct !== 0 && correct !== 1 && correct !== 2 && correct !== 3) return null;
    out.push({ question, options, correct });
  }
  return out;
}

const toRows = (qs: QuestionInput[]): QuestionRow[] =>
  qs.map((q, i) => ({
    id: randomUUID(),
    event_id: EVENT_ID,
    question: q.question,
    options: q.options,
    correct_index: q.correct,
    position: i,
  }));

function parseReveal(b: Record<string, unknown>): { mode: 'instant' | 'scheduled'; at: string | null } | null {
  if (b.revealMode === 'instant') return { mode: 'instant', at: null };
  if (b.revealMode === 'scheduled' && typeof b.revealAt === 'string') {
    const t = Date.parse(b.revealAt);
    if (!Number.isFinite(t)) return null;
    return { mode: 'scheduled', at: new Date(t).toISOString() };
  }
  return null;
}

export async function handleParent(ctx: Ctx): Promise<Result> {
  if (ctx.method !== 'POST') return fail(405, 'method_not_allowed');
  const b = ctx.body;
  const ev = await store().getEvent(EVENT_ID);

  switch (b.action) {
    case 'status': {
      const lockedUntil = ev?.pin_locked_until ? Date.parse(ev.pin_locked_until) : 0;
      return ok({
        hasPin: !!ev?.pin_hash,
        configured: isConfigured(ev),
        lockedForMs: Math.max(0, lockedUntil - Date.now()),
        sessionValid: validSession(b.session, ev),
      });
    }

    case 'setup': {
      if (ev?.pin_hash) return fail(409, 'Kurulum zaten yapılmış. PIN ile giriş yapın.', { code: 'already_setup' });
      const name = cleanText(b.name, 60);
      if (!name) return fail(400, 'Lütfen görünecek bir ad yazın.');
      if (!isGender(b.gender)) return fail(400, 'Lütfen cinsiyeti seçin.');
      if (typeof b.pin !== 'string' || !PIN_RE.test(b.pin)) return fail(400, 'PIN 4–6 haneli bir sayı olmalı.');
      const reveal = parseReveal(b);
      if (!reveal) return fail(400, 'Açıklanma zamanını kontrol edin.');
      const questions = parseQuestions(b.questions);
      if (!questions) return fail(400, 'Sorulardan birinde eksik ya da tekrar eden şık var.');

      const row: EventRow = {
        id: EVENT_ID,
        display_name: name,
        gender_enc: encryptGender(b.gender, EVENT_ID),
        pin_hash: await hashPin(b.pin),
        reveal_mode: reveal.mode,
        reveal_at: reveal.at,
        pin_fail_count: 0,
        pin_locked_until: null,
        session_version: (ev?.session_version ?? 0) + 1,
      };
      await store().saveEvent(row);
      await store().replaceQuestions(EVENT_ID, toRows(questions));
      return ok({ session: sessionFor(row) });
    }

    case 'login': {
      if (!ev?.pin_hash) return fail(409, 'Henüz kurulum yapılmamış.', { code: 'not_setup' });
      const check = await checkPin(ev, b.pin);
      if (!check.ok) return check.result;
      return ok({ session: sessionFor(ev) });
    }
  }

  // ── Bundan sonrası oturum ister ──
  if (!validSession(b.session, ev)) return fail(401, 'Oturum süresi doldu, lütfen PIN ile tekrar girin.', { code: 'no_session' });

  switch (b.action) {
    case 'dashboard': {
      const [guests, questions] = await Promise.all([store().listGuests(EVENT_ID), store().listQuestions(EVENT_ID)]);
      return ok({
        name: ev.display_name,
        genderSet: !!ev.gender_enc, // yalnızca "ayarlandı mı" bilgisi; değer asla dönmez
        revealMode: ev.reveal_mode,
        revealAt: ev.reveal_at,
        questions: questions.map((q) => ({ question: q.question, options: q.options, correct: q.correct_index })),
        guests: guests.map((g) => ({
          name: g.name,
          guess: g.guess,
          startedAt: g.started_at,
          finished: !!g.finished_at,
        })),
      });
    }

    case 'update': {
      const patch: Partial<EventRow> = {};
      if (b.name !== undefined) {
        const name = cleanText(b.name, 60);
        if (!name) return fail(400, 'Ad boş olamaz.');
        patch.display_name = name;
      }
      if (b.revealMode !== undefined) {
        const reveal = parseReveal(b);
        if (!reveal) return fail(400, 'Açıklanma zamanını kontrol edin.');
        patch.reveal_mode = reveal.mode;
        patch.reveal_at = reveal.at;
      }
      if (b.questions !== undefined) {
        const questions = parseQuestions(b.questions);
        if (!questions) return fail(400, 'Sorulardan birinde eksik ya da tekrar eden şık var.');
        await store().replaceQuestions(EVENT_ID, toRows(questions));
      }
      if (Object.keys(patch).length) await store().updateEvent(EVENT_ID, patch);
      return ok({ saved: true });
    }

    case 'change-gender': {
      const check = await checkPin(ev, b.pin);
      if (!check.ok) return check.result;
      if (!isGender(b.gender)) return fail(400, 'Lütfen cinsiyeti seçin.');
      await store().updateEvent(EVENT_ID, { gender_enc: encryptGender(b.gender, EVENT_ID) });
      return ok({ saved: true });
    }

    case 'logout-all': {
      await store().updateEvent(EVENT_ID, { session_version: ev.session_version + 1 });
      return ok({ saved: true });
    }
  }
  return fail(400, 'unknown_action');
}
