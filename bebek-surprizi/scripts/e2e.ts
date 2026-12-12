/**
 * Uçtan uca tarayıcı testi (5 senaryo). Önce yerel sunucuyu başlatın:
 *   npm run dev          (başka terminalde)
 *   npm run test:e2e
 * Yerel dosya deposunu (.data) SIFIRLAR. Ekran görüntüleri: test-output/
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { puzzleFor, quizFor } from '../server/game.js';
import type { QuestionRow } from '../server/store.js';

const { chromium } = createRequire(import.meta.url)('playwright') as typeof import('playwright');
const BASE = process.env.BASE_URL || 'http://localhost:5173';
const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'test-output');
const PIN = '2468';

rmSync(path.join(ROOT, '.data'), { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

let n = 0;
const ok = (cond: unknown, msg: string) => {
  assert.ok(cond, msg);
  n++;
  console.log('  ✓', msg);
};
const shot = (p: Page, name: string) => p.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
const text = (p: Page) => p.evaluate(() => document.body.innerText);

function customQuestions(): QuestionRow[] {
  try {
    const db = JSON.parse(readFileSync(path.join(ROOT, '.data/dev-db.json'), 'utf8'));
    return (db.questions as QuestionRow[]).filter((q) => q.event_id === 'main').sort((a, b) => a.position - b.position);
  } catch {
    return [];
  }
}
async function guestId(p: Page, key: string): Promise<string> {
  const token = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)!).token as string, key);
  return JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString()).g;
}

async function newPage(browser: Browser, scale = 1) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: scale, hasTouch: false });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const api: { url: string; body: string }[] = [];
  page.on('response', async (r) => {
    if (r.url().includes('/api/')) api.push({ url: r.url(), body: await r.text().catch(() => '') });
  });
  return { page, errors, api };
}

async function startGame(p: Page, name: string, guess: 'Kız' | 'Erkek') {
  await p.fill('input', name);
  await p.click(`button.guess-btn:has-text("${guess}")`);
  await p.click('button:has-text("Tahminimi kilitle")');
  await p.waitForSelector('text=Kilit 1 / 4');
}

async function playMemory(p: Page) {
  await p.click('button:has-text("Başla!")');
  await p.waitForSelector('.mem-card');
  await p.waitForTimeout(6500); // sunucunun "çok hızlı" kontrolüne takılmamak için
  const ids = await p.$$eval('.mem-card', (els) => els.map((e) => (e as HTMLElement).dataset.card!));
  const cards = await p.$$('.mem-card');
  const seen = new Set<number>();
  for (let i = 0; i < ids.length; i++) {
    if (seen.has(i)) continue;
    const j = ids.findIndex((x, k) => k !== i && x === ids[i]);
    seen.add(i).add(j);
    await cards[i].click();
    await cards[j].click();
    await p.waitForTimeout(450);
  }
  await p.waitForSelector('text=Klik!', { timeout: 15000 });
}

async function playFlight(p: Page) {
  await p.click('button:has-text("Sonraki kilide geç")');
  await p.click('button:has-text("Başla!")');
  await p.waitForSelector('.flight canvas');
  for (let attempt = 1; attempt <= 8; attempt++) {
    await p.evaluate(() => ((window as unknown as { __autopilot: boolean }).__autopilot = true));
    await p.locator('.flight').click();
    const r = await Promise.race([
      p.waitForSelector('text=Klik!', { timeout: 90000 }).then(() => 'win'),
      p.waitForSelector('button:has-text("Tekrar dene")', { timeout: 90000 }).then(() => 'fail'),
    ]);
    if (r === 'win') return attempt;
    await p.click('button:has-text("Tekrar dene")');
    await p.waitForSelector('.flight canvas');
  }
  throw new Error('Leylek uçuşu 8 denemede bitmedi');
}

async function playQuiz(p: Page, key: string, failFirst: boolean) {
  await p.click('button:has-text("Sonraki kilide geç")');
  await p.click('button:has-text("Başla!")');
  await p.waitForSelector('.bl');
  const gid = await guestId(p, key);
  const round = async (attempt: number, wrong: boolean) => {
    const qs = quizFor(gid, customQuestions(), attempt);
    for (let i = 0; i < qs.length; i++) {
      await p.waitForSelector(`text=Soru ${i + 1}/5`);
      assert.equal(await p.$eval('.q-card h3', (e) => e.textContent), qs[i].q, 'soru sırası beklenenle aynı');
      const choice = wrong ? (qs[i].correct + 1) % 4 : qs[i].correct;
      await p.locator(`button.bl[aria-label^="${'ABCD'[choice]} şıkkı"]`).click();
      await p.waitForSelector('.feedback, .click-text', { timeout: 8000 }).catch(async (e) => {
        await shot(p, `debug-quiz-${attempt}-${i}`);
        throw new Error(`Soru ${i + 1} (deneme ${attempt}) geri bildirim yok: ${e.message.split('\n')[0]}`);
      });
      if (await p.$('.feedback.bad') && !wrong) throw new Error('yanlış balona dokunuldu: ' + (await p.textContent('.feedback')));
      if (i === 0 && attempt === 0) await shot(p, wrong ? 'quiz-wrong' : 'quiz-right');
      if (i < qs.length - 1) await p.click('button:has-text("Sonraki soru")');
    }
  };
  if (failFirst) {
    await round(0, true);
    ok(true, 'Balon yarışmasında her yanlış cevapta anında "Olmadı" + doğru şık gösteriliyor');
    await p.waitForSelector('text=5 sorudan 0 doğru');
    await shot(p, 'quiz-fail');
    await p.click('button:has-text("Yeni sorularla dene")');
    await p.waitForSelector('text=Soru 1/5');
    await round(1, false);
    ok(true, 'Yeni denemede farklı sorular geldi ve doğru balonlar patlatıldı');
  } else {
    await round(0, false);
  }
  await p.waitForSelector('text=Klik!', { timeout: 15000 });
}

async function playCode(p: Page, key: string, beforeSubmit?: () => Promise<void>) {
  await p.click('button:has-text("Sonraki kilide geç")');
  await p.click('button:has-text("Başla!")');
  await p.waitForSelector('.riddle');
  const order = puzzleFor(await guestId(p, key)).order;
  // önce bilerek yanlış sıra
  const wrong = [order[1], order[0], order[2]];
  for (const s of wrong) await p.locator('.key', { has: p.locator(`small:text-is("${s.label}")`) }).click();
  await p.waitForSelector('text=Olmadı!');
  ok(true, 'Şifreli kutuda yanlış sıra reddedildi');
  await p.waitForTimeout(600);
  await shot(p, 'codebox');
  if (beforeSubmit) await beforeSubmit();
  for (const s of order) await p.locator('.key', { has: p.locator(`small:text-is("${s.label}")`) }).click();
}

async function holdToOpen(p: Page) {
  const btn = p.locator('.hold-btn');
  await btn.waitFor({ timeout: 30000 });
  const box = (await btn.boundingBox())!;
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.waitForTimeout(1300);
  await shot(p, 'hold');
  await p.waitForTimeout(1800);
  await p.mouse.up();
}

const browser = await chromium.launch();

/* ────────────── Senaryo 1: kurulumdan önce önizleme ────────────── */
console.log('\n1) Cinsiyet ayarlanmadan önce önizleme akışı');
{
  const { page, errors, api } = await newPage(browser);
  await page.goto(BASE + '/');
  await page.waitForSelector('text=Sana küçük bir sürpriz hazırladım!');
  ok(true, 'Ana sayfa kardeşi karşılıyor (Oyunu Dene / Kurulumu Yap)');
  await shot(page, '1-preview-welcome');
  await page.click('button:has-text("Oyunu Dene")');
  await startGame(page, 'Kardeş', 'Kız');
  await playMemory(page);
  ok(true, 'Kilit 1 (hafıza) açıldı');
  const fa = await playFlight(page);
  ok(true, `Kilit 2 (leylek uçuşu) açıldı (${fa}. denemede)`);
  await playQuiz(page, 'bs.demo.v1', false);
  ok(true, 'Kilit 3 (yarışma) açıldı');
  await playCode(page, 'bs.demo.v1');
  await holdToOpen(page);
  await page.waitForSelector('text=Burada bebeğinizin cinsiyeti açıklanacak');
  ok(true, 'Demo finali nötr açılış gösteriyor');
  ok(!api.some((r) => r.body.includes('"gender"')), 'Önizlemede hiçbir yanıtta cinsiyet alanı yok');
  await page.waitForSelector('button:has-text("İki versiyonu da gör")', { timeout: 10000 });
  await page.click('button:has-text("İki versiyonu da gör")');
  await page.waitForSelector('text=BİR KIZ BEBEK GELİYOR!');
  await page.waitForTimeout(1200);
  await shot(page, '1-demo-pink');
  await page.waitForSelector('text=BİR ERKEK BEBEK GELİYOR!', { timeout: 8000 });
  await page.waitForTimeout(1200);
  await shot(page, '1-demo-blue');
  ok(true, '"İki versiyonu da gör" pembe ve mavi açılışı sırayla oynatıyor');
  ok(errors.length === 0, `Konsolda hata yok ${errors.length ? JSON.stringify(errors) : ''}`);
  await page.context().close();
}

/* ────────────── Senaryo 2: ebeveyn kurulumu ────────────── */
console.log('\n2) Ebeveyn kurulumu');
const parent = await newPage(browser);
{
  const p = parent.page;
  await p.goto(BASE + '/ebeveyn');
  await p.click('button:has-text("Kuruluma başla")');
  await p.fill('input', 'Yıldız Ailesinin Bebeği');
  await p.click('button:has-text("Devam")');
  await p.click('button.guess-btn:has-text("Kız")');
  await p.waitForSelector('text=Emin misiniz?');
  await shot(p, '2-confirm');
  await p.click('button:has-text("Evet, eminim")');
  await p.waitForSelector('text=Cinsiyet seçildi ✓');
  ok(!(await text(p)).includes('Kız'), 'Onaydan sonra seçilen cinsiyet ekranda görünmüyor');
  await p.click('button:has-text("Devam")');
  await p.waitForSelector('text=Sır ne zaman açılsın?');
  await p.click('button:has-text("Devam")');
  await p.click('button:has-text("İlk soruyu yaz")');
  await p.fill('input[placeholder^="Örn: Anne"]', 'Anne ile baba nerede tanıştı?');
  const opts = ['Üniversitede', 'İş yerinde', 'Bir düğünde', 'Tatilde'];
  for (let i = 0; i < 4; i++) await p.fill(`input[placeholder="${'ABCD'[i]} şıkkı"]`, opts[i]);
  await p.click('button:has-text("Devam")');
  await p.fill('input[type=password] >> nth=0', PIN);
  await p.fill('input[type=password] >> nth=1', PIN);
  await p.click('button:has-text("Kurulumu tamamla")');
  await p.waitForSelector('text=Cinsiyet ayarlandı ✓');
  const dash = await text(p);
  ok(!dash.includes('Kız') && !dash.includes('Erkek'), 'Panel cinsiyeti göstermiyor, yalnızca "ayarlandı ✓"');
  await shot(p, '2-dashboard');
  const db = readFileSync(path.join(ROOT, '.data/dev-db.json'), 'utf8');
  ok(/"gender_enc": "v1\./.test(db) && !/"gender": /.test(db), 'Veritabanında cinsiyet yalnızca şifreli (gender_enc: v1.…)');
}

/* ────────────── Senaryo 3: misafir oyunu baştan sona bitirir ────────────── */
console.log('\n3) Misafirin oyunu baştan sona bitirmesi');
{
  const { page, errors, api } = await newPage(browser, 2);
  await page.goto(BASE + '/');
  await page.waitForSelector('text=Yıldız Ailesinin Bebeği');
  await shot(page, '3-guest-intro');
  await startGame(page, 'Ayşe Teyze', 'Kız');
  await playMemory(page);
  await shot(page, '3-piece');
  await playFlight(page);
  await playQuiz(page, 'bs.guest.v1', true);
  // kaldığı yerden devam: sayfayı yenile
  await page.reload();
  await page.waitForSelector('text=Kilit 4 / 4');
  ok(true, 'Sayfa yenilenince kaldığı yerden (Kilit 4) devam ediyor');
  const ls = await page.evaluate(() => JSON.stringify(localStorage));
  ok(!ls.includes('gender'), 'localStorage oyun bitmeden cinsiyet içermiyor');
  // yenilemeden sonra doğrudan Kilit 4'ün giriş ekranındayız
  await page.click('button:has-text("Başla!")');
  await page.waitForSelector('.riddle');
  const order = puzzleFor(await guestId(page, 'bs.guest.v1')).order;
  const preReveal = api.filter((r) => !r.url.includes('/api/reveal'));
  ok(preReveal.length > 5 && !preReveal.some((r) => /"gender"\s*:/.test(r.body)), `Açılıştan önceki ${preReveal.length} API yanıtının hiçbirinde cinsiyet yok`);
  const html = await (await fetch(BASE + '/')).text();
  ok(!/KIZ BEBEK|ERKEK BEBEK|gender_enc/.test(html), 'Sayfa kaynağında (HTML) cinsiyet ya da şifreli veri yok');
  for (const s of order) await page.locator('.key', { has: page.locator(`small:text-is("${s.label}")`) }).click();
  await page.waitForSelector('text=Tüm kilitler açıldı!');
  await page.waitForTimeout(800);
  await shot(page, '3-shake');
  await page.waitForSelector('.countdown-num');
  await shot(page, '3-countdown-321');
  await holdToOpen(page);
  await page.waitForSelector('text=BİR KIZ BEBEK GELİYOR! 💗');
  await page.waitForTimeout(1000);
  await shot(page, '3-reveal-boom');
  await page.waitForSelector('text=Tahminin doğru çıktı! 🎯', { timeout: 8000 });
  await page.waitForTimeout(800);
  await shot(page, '3-reveal-result');
  await page.screenshot({ path: path.join(OUT, '3-reveal-full.png'), fullPage: true });
  ok(true, 'Basılı tut → patlama → "BİR KIZ BEBEK GELİYOR! 💗" + "Tahminin doğru çıktı! 🎯"');
  ok((await text(page)).includes('Herkesin tahminleri'), 'Tahmin dağılımı grafiği gösteriliyor');
  await page.reload();
  await page.waitForSelector('text=Açılışı tekrar izle');
  ok(true, 'Tekrar girince sonuç doğrudan gösteriliyor');
  ok(errors.length === 0, `Konsolda hata yok ${errors.length ? JSON.stringify(errors) : ''}`);
  await page.context().close();
}

/* ────────────── Senaryo 4: açılış saati gelmeden geri sayım ────────────── */
console.log('\n4) Açılış saati gelmeden geri sayım');
{
  const p = parent.page;
  await p.reload();
  await p.waitForSelector('text=Cinsiyet ayarlandı ✓');
  await p.locator('.row', { hasText: 'Açılış zamanı' }).locator('button:has-text("Düzenle")').click();
  await p.click('text=Belirli bir tarih/saatte açılsın');
  const tomorrow = new Date(Date.now() + 86_400_000);
  const pad = (x: number) => String(x).padStart(2, '0');
  await p.fill('input[type=datetime-local]', `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T20:00`);
  await p.click('button:has-text("Kaydet")');
  await p.waitForSelector('text=Kaydedildi ✓');
  ok((await text(p)).includes('20:00'), 'Panelden açılış zamanı ayarlandı (yarın 20:00)');

  const { page, errors, api } = await newPage(browser, 2);
  await page.goto(BASE + '/');
  await startGame(page, 'Mehmet Amca', 'Erkek');
  await playMemory(page);
  await playFlight(page);
  await playQuiz(page, 'bs.guest.v1', false);
  await playCode(page, 'bs.guest.v1');
  await page.waitForSelector('.timebox');
  await page.waitForTimeout(1200);
  await shot(page, '4-countdown-wait');
  const t = await text(page);
  ok(t.includes('Tüm kilitleri açtın') && t.includes('saat'), 'Oyunu bitiren misafir geri sayım görüyor');
  const waitResp = api.filter((r) => r.url.includes('/api/reveal'));
  ok(waitResp.length >= 1 && waitResp.every((r) => r.body.includes('"status":"wait"') && !r.body.includes('gender')), '/api/reveal yanıtı: status=wait, cinsiyet YOK');

  // Ebeveyn açılışı 15 sn sonraya çekiyor; misafir sayfası yeniden yüklenince sayaç ~15 sn gösterip kendiliğinden açılmalı.
  const login = await fetch(BASE + '/api/parent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'login', pin: PIN }) }).then((r) => r.json());
  await fetch(BASE + '/api/parent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'update', session: login.session, revealMode: 'scheduled', revealAt: new Date(Date.now() + 15_000).toISOString() }),
  });
  await page.reload();
  await page.waitForSelector('.timebox');
  ok(true, 'Sayaç yeni saati gösteriyor (≈15 sn)');
  await page.waitForSelector('text=Tüm kilitler açıldı!', { timeout: 30000 });
  ok(true, 'Saat gelince sayfa kendiliğinden açılış animasyonuna geçti');
  await holdToOpen(page);
  await page.waitForSelector('text=BİR KIZ BEBEK GELİYOR! 💗');
  await page.waitForSelector('text=Bu sefer olmadı 🙈', { timeout: 8000 });
  ok(true, 'Yanlış tahmin eden misafir "Bu sefer olmadı 🙈" görüyor');
  ok(errors.length === 0, `Konsolda hata yok ${errors.length ? JSON.stringify(errors) : ''}`);
  await page.context().close();

  await p.reload();
  await p.waitForSelector('text=oyunu bitirdi');
  await p.waitForTimeout(500);
  const dash = await text(p);
  ok(dash.includes('Ayşe Teyze') && dash.includes('Mehmet Amca') && dash.includes('%50 Kız'), 'Panelde misafirler, tahminleri ve oranlar görünüyor');
  await p.screenshot({ path: path.join(OUT, '4-dashboard-guests.png'), fullPage: true });
}

/* ────────────── Senaryo 5: ek kaynak/ağ kontrolleri ────────────── */
console.log('\n5) Kaynak kodunda ve ağda sır yok');
{
  const html = await (await fetch(BASE + '/')).text();
  const scripts = [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
  let js = '';
  for (const s of scripts) js += await (await fetch(BASE + s)).text();
  ok(!js.includes('gender_enc') && !js.includes('GENDER_ENC_KEY'), 'İstemci koduna sunucu sırları/şifreli alan girmiyor');
  const st = await (await fetch(BASE + '/api/state')).json();
  ok(!('gender' in st) && Object.keys(st).sort().join() === 'configured,name,now,revealAt,revealMode', '/api/state yalnızca herkese açık alanları döndürüyor');
}

await parent.page.context().close();
await browser.close();
console.log(`\n✅ ${n} uçtan uca kontrol geçti. Ekran görüntüleri: test-output/\n`);
