/**
 * API seviyesinde güvenlik kontrolleri (tarayıcı gerekmez):
 *   npx tsx scripts/security-check.ts
 *
 * 1) Aynı misafir akışı "Kız" ve "Erkek" kurulumlarıyla çalıştırılır; açılıştan ÖNCEKİ
 *    tüm API yanıtları (jetonlar hariç tutulmadan, zaman damgaları sabitlenerek) birebir aynı olmalı.
 * 2) Veritabanındaki şifreli değerlerin uzunlukları eşit, düz metin yok.
 * 3) Kestirme denemeleri: sahte jeton, eksik kilitle /reveal, çok hızlı kilit, yanlış PIN kilidi.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const dir = mkdtempSync(path.join(tmpdir(), 'bs-sec-'));
process.chdir(dir); // dosya deposu bu geçici klasöre yazsın
delete process.env.SUPABASE_URL;

const { handleGame, handleParent, handleReveal, handleState } = await import('../server/handlers.js');
const { puzzleFor, quizFor } = await import('../server/game.js');
const { store } = await import('../server/store.js');

// Zamanı kontrol edelim (kilit başına en kısa süre kuralını beklemeden test etmek için).
let fakeNow = Date.parse('2026-12-20T10:00:00Z');
Date.now = () => fakeNow;

const call = async (fn: (c: { method: string; body: Record<string, unknown> }) => Promise<{ status: number; body: unknown }>, body: Record<string, unknown>) =>
  fn({ method: 'POST', body });

let passed = 0;
const ok = (cond: unknown, msg: string) => {
  assert.ok(cond, msg);
  passed++;
  console.log('  ✓', msg);
};

type Call = { fn: 'game' | 'parent' | 'state'; body: Record<string, unknown>; at: number };
const fns = { game: handleGame, parent: handleParent, state: async () => handleState() };

function resetDb() {
  rmSync(path.join(dir, '.data'), { recursive: true, force: true });
}

async function setupEvent(gender: 'K' | 'E') {
  resetDb();
  const r = await call(handleParent, { action: 'setup', name: 'Test Ailesi', gender, pin: '1234', revealMode: 'instant', revealAt: null, questions: [] });
  assert.equal(r.status, 200);
  return (r.body as { session: string }).session;
}

let quizIds: string[][] = [];

/** "Kız" kurulumunda tam bir misafir akışı oyna, yapılan istekleri kaydet. */
async function recordFlow(session: string) {
  const calls: Call[] = [];
  const out: string[] = [];
  const doCall = async (fn: Call['fn'], body: Record<string, unknown>) => {
    calls.push({ fn, body, at: fakeNow });
    const r = await fns[fn]({ method: 'POST', body });
    out.push(JSON.stringify(r));
    return r.body as Record<string, unknown>;
  };
  await doCall('state', {});
  await doCall('parent', { action: 'dashboard', session });
  const start = await call(handleGame, { action: 'start', name: 'Ayşe', guess: 'K' });
  let token = (start.body as { token: string }).token;
  const gid = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString()).g as string;
  fakeNow += 7_000;
  token = (await doCall('game', { action: 'complete', token, lock: 1 })).token as string;
  fakeNow += 13_000;
  token = (await doCall('game', { action: 'complete', token, lock: 2 })).token as string;
  await doCall('game', { action: 'quiz', token });
  const custom = await store().listQuestions('main');
  const qs0 = quizFor(gid, custom, 0);
  for (let i = 0; i < 5; i++) {
    token = (await doCall('game', { action: 'quiz-answer', token, index: i, choice: (qs0[i].correct + 1) % 4 })).token as string;
  }
  await doCall('game', { action: 'quiz', token }); // yeni deneme → yeni sorular
  const qs1 = quizFor(gid, custom, 1);
  for (let i = 0; i < 5; i++) {
    token = (await doCall('game', { action: 'quiz-answer', token, index: i, choice: qs1[i].correct })).token as string;
  }
  quizIds = [qs0.map((q) => q.id), qs1.map((q) => q.id)];
  await doCall('game', { action: 'riddle', token });
  token = (await doCall('game', { action: 'code-submit', token, code: ['x', 'y', 'z'] })).token as string;
  const code = puzzleFor(gid).order.map((s) => s.id);
  token = (await doCall('game', { action: 'code-submit', token, code })).token as string;
  return { calls, out, token, gid };
}

/** Aynı istekleri aynı zaman damgalarıyla başka bir kurulumda tekrar oynat. */
async function replay(calls: Call[]) {
  const out: string[] = [];
  for (const c of calls) {
    fakeNow = c.at;
    out.push(JSON.stringify(await fns[c.fn]({ method: 'POST', body: c.body })));
  }
  return out;
}

console.log('\n1) Açılıştan önceki yanıtlar cinsiyetten bağımsız mı?');
const t0Now = fakeNow;
const sessionK = await setupEvent('K');
const recK = await recordFlow(sessionK);
const encK = JSON.parse(readFileSync(path.join(dir, '.data/dev-db.json'), 'utf8')).events.main.gender_enc as string;
const revealK = await call(handleReveal, { token: recK.token });

fakeNow = t0Now;
const sessionE = await setupEvent('E');
// Ebeveyn oturum jetonu farklı süre/sürüm taşıyabilir: E oturumunu kullan.
const callsE = recK.calls.map((c) => (c.body.session ? { ...c, body: { ...c.body, session: sessionE } } : c));
const outE = await replay(callsE);
const rawE = JSON.parse(readFileSync(path.join(dir, '.data/dev-db.json'), 'utf8'));
const encE = rawE.events.main.gender_enc as string;
const revealE = await call(handleReveal, { token: recK.token });

ok(recK.out.length === 19, `${recK.out.length} adımlık misafir akışı kaydedildi (hatalı denemeler dahil)`);
ok(recK.out.every((r, i) => r === outE[i]), 'Açılıştan önceki TÜM yanıtlar Kız/Erkek kurulumunda bayt bayt aynı');
ok(!recK.out.some((r) => r.includes('"gender"')), 'Açılıştan önceki hiçbir yanıtta "gender" alanı yok');
ok(recK.out[1].includes('"genderSet":true') && !/"gender":/.test(recK.out[1]), 'Ebeveyn paneli yalnızca "ayarlandı" bilgisini veriyor');

const overlap = quizIds[0].filter((id) => quizIds[1].includes(id)).length;
ok(overlap === 0, 'Başarısız denemeden sonra tamamen farklı sorular geliyor');
ok(recK.out.slice(5, 10).every((r) => r.includes('"correct":false') && r.includes('"correctIndex"')), 'Her cevaptan sonra anında doğru/yanlış ve doğru şık dönüyor');

console.log('\n2) Veritabanında düz metin yok');
ok(encK.length === encE.length, `Şifreli değer uzunlukları eşit (${encK.length} = ${encE.length})`);
ok(encK !== encE && encK.startsWith('v1.'), 'Şifreli değerler sürümlü ve rastgele IV ile farklı');
ok(!/"(K|E|Kız|Erkek|kiz|erkek|girl|boy)"/i.test(JSON.stringify(rawE.events.main)), 'events satırında okunabilir cinsiyet yok');
const b = { session: sessionE, codeToken: recK.token };

console.log('\n3) Açılış yalnızca 4 kilit sonrası');
ok((revealK.body as { gender: string }).gender === 'K' && (revealE.body as { gender: string }).gender === 'E', 'Aynı jetonla açılış, o anki kuruluma göre doğru cinsiyeti veriyor');

const s0 = await call(handleGame, { action: 'start', name: 'Meraklı', guess: 'E' });
let t0 = (s0.body as { token: string }).token;
ok((await call(handleReveal, { token: t0 })).status === 403, 'Kilitler açılmadan /api/reveal → 403');
const [body, sig] = t0.split('.');
const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url').toString()), l: 15 })).toString('base64url') + '.' + sig;
ok((await call(handleReveal, { token: forged })).status === 401, 'Elle değiştirilmiş jeton (l=15) → 401');
ok((await call(handleReveal, { token: 'abc.def' })).status === 401, 'Rastgele jeton → 401');
ok((await call(handleGame, { action: 'complete', token: t0, lock: 2 })).status === 403, 'Kilit atlama (1 olmadan 2) → 403');
fakeNow += 1_000;
const fast = await call(handleGame, { action: 'complete', token: t0, lock: 1 });
ok(fast.status === 429, 'Çok hızlı kilit tamamlama → 429');
fakeNow += 10_000;
t0 = ((await call(handleGame, { action: 'complete', token: t0, lock: 1 })).body as { token: string }).token;
ok((await call(handleGame, { action: 'quiz', token: t0 })).status === 403, 'Kilit 2 olmadan yarışma → 403');
const wrong = await call(handleGame, { action: 'code-submit', token: t0, code: ['ay', 'yildiz', 'gunes'] });
ok(wrong.status === 403, 'Kilit 3 olmadan şifre denemesi → 403');

{
  fakeNow += 30_000;
  let qt = ((await call(handleGame, { action: 'start', name: 'Çift', guess: 'K' })).body as { token: string }).token;
  fakeNow += 7_000;
  qt = ((await call(handleGame, { action: 'complete', token: qt, lock: 1 })).body as { token: string }).token;
  fakeNow += 13_000;
  qt = ((await call(handleGame, { action: 'complete', token: qt, lock: 2 })).body as { token: string }).token;
  const r1 = await call(handleGame, { action: 'quiz-answer', token: qt, index: 0, choice: 0 });
  const t2 = (r1.body as { token: string }).token;
  ok((await call(handleGame, { action: 'quiz-answer', token: t2, index: 0, choice: 1 })).status === 400, 'Aynı soruya ikinci kez cevap verilemiyor');
  const viewBefore = (await call(handleGame, { action: 'quiz', token: qt })).body as { results: unknown[] };
  ok(viewBefore.results.every((x) => x === null), 'Cevaplanmamış soruların doğru şıkkı istemciye gönderilmiyor');
}

console.log('\n4) Zamanlanmış açılış');
await call(handleParent, { action: 'update', session: b.session, revealMode: 'scheduled', revealAt: new Date(fakeNow + 3_600_000).toISOString() });
const waitR = await call(handleReveal, { token: b.codeToken });
ok((waitR.body as { status: string }).status === 'wait' && !JSON.stringify(waitR.body).includes('gender'), 'Saat gelmeden: status=wait, cinsiyet yok');
fakeNow += 3_600_001;
const afterR = await call(handleReveal, { token: b.codeToken });
ok((afterR.body as { status: string }).status === 'revealed', 'Saat gelince: status=revealed');

console.log('\n5) PIN koruması');
for (let i = 0; i < 4; i++) {
  const r = await call(handleParent, { action: 'login', pin: '0000' });
  assert.equal(r.status, 401);
}
const fifth = await call(handleParent, { action: 'login', pin: '0000' });
ok(fifth.status === 423, '5. hatalı PIN → panel kilitlendi (423)');
ok((await call(handleParent, { action: 'login', pin: '1234' })).status === 423, 'Kilitliyken doğru PIN bile reddediliyor');
fakeNow += 10 * 60_000 + 1;
ok((await call(handleParent, { action: 'login', pin: '1234' })).status === 200, '10 dakika sonra doğru PIN kabul ediliyor');
ok((await call(handleParent, { action: 'setup', name: 'x', gender: 'K', pin: '9999', revealMode: 'instant' })).status === 409, 'Kurulum ikinci kez yapılamıyor (409)');
ok((await call(handleParent, { action: 'dashboard', session: 'sahte' })).status === 401, 'Sahte oturumla panel → 401');
ok((await call(handleParent, { action: 'change-gender', session: b.session, pin: '1111', gender: 'K' })).status === 401, 'Cinsiyet değiştirmek PIN ister');

console.log(`\n✅ ${passed} güvenlik kontrolü geçti.\n`);
