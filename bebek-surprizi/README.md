# 🎁 Leylek Postası — Bebek Cinsiyeti Öğrenme Oyunu

Mobilde hızlı açılan, Türkçe bir “cinsiyet açıklama” oyunu. Leylek, bebeğin sırrını taşıyan
sihirli bir kutu getirmiş. Kutu 4 kilitle kapalı. Misafirler kilitleri açar, sonunda kutu patlar:
**“BİR KIZ BEBEK GELİYOR! 💗”** ya da **“BİR ERKEK BEBEK GELİYOR! 💙”**.

Cinsiyeti yalnızca anne ve baba bilir. Uygulamayı kuran kişi bile göremez.

---

## Akış

| Kim | Ne görür |
|---|---|
| **Kardeşin (henüz kurulum yokken)** | Ana sayfada karşılama: “Oyunu Dene” (tam demo, finalde nötr açılış ve *iki versiyonu da gör*) ve “Kurulumu Yap” |
| **Anne/Baba** (`/ebeveyn`) | Kurulum sihirbazı: ad → cinsiyet (onaylı) → açılış zamanı → kendi soruları (isteğe bağlı) → PIN. Sonra panel: misafirler, tahminler, oranlar, paylaşım, demo |
| **Misafir** | İsim + tahmin → 4 kilit → (açılış saati gelmediyse geri sayım) → basılı tut → patlama → “Tahminin doğru çıktı! 🎯” ve herkesin tahminleri |

**Kilitler:** 1) Hafıza kartları (6 çift, 60 sn) · 2) Leylek uçuşu (10 yıldız) · 3) Balon yarışması: doğru
cevabı taşıyan balonu patlat, her soruda anında doğru/yanlış gösterilir (5 sorudan en az 3 doğru; olmazsa
yeni sorularla tekrar) · 4) Şifreli kutu (kazanılan 3 sembolü bilmecedeki sırayla gir).
Başarısızlıkta can kaybı yok. 3 başarısızlıktan sonra o kilitte kolaylık açılır: daha fazla süre ve kartlara
kısa bakış, daha geniş bulut aralığı, 50/50 ya da ilk sembol ipucu.

## Dosya yapısı

```
bebek-surprizi/
├── api/                    Vercel sunucu fonksiyonları (ince sarmalayıcılar)
│   ├── state.ts            GET  herkese açık durum (kurulu mu, ad, açılış zamanı)
│   ├── game.ts             POST start / complete / quiz / quiz-answer / riddle / code-submit
│   ├── reveal.ts           POST cinsiyeti YALNIZCA burada, 4 kilit + saat şartıyla döndürür
│   └── parent.ts           POST status / setup / login / dashboard / update / change-gender
├── server/                 Yalnızca sunucuda çalışan kod (tarayıcıya hiç gitmez)
│   ├── config.ts           Ortam değişkenleri, anahtarlar
│   ├── crypto.ts           AES-256-GCM, scrypt PIN, HMAC jetonları
│   ├── game.ts             Şifre parçaları, bilmece, sorular, doğru cevaplar
│   ├── handlers.ts         Tüm API mantığı
│   ├── http.ts             Vercel ve yerel sunucu için ortak HTTP adaptörü
│   └── store.ts            Supabase (PostgREST) ya da yerelde JSON dosyası
├── src/                    React arayüzü (Preact/compat ile derlenir)
│   ├── components/Art.tsx  SVG leylek, asma kilitli kutu, manzara, balonlar, bebek eşyaları
│   ├── screens/            Home, GuestIntro, GameFlow, PieceEarned, Finale
│   ├── screens/games/      MemoryGame, FlightGame (canvas), QuizGame (balonlar), CodeBox
│   ├── screens/parent/     Kurulum sihirbazı, giriş, panel
│   └── lib/                api, ses (Web Audio), konfeti, depolama
├── supabase/schema.sql     Tablolar + RLS
├── public/                 favicon.svg, og-image.png (nötr WhatsApp önizlemesi)
└── scripts/                security-check.ts, e2e.ts, make-og.ts
```

## Güvenlik: sır nasıl korunuyor?

- **Cinsiyet istemciye oyun bitmeden hiç gitmez.** HTML'de, JS paketinde, localStorage'da ve
  `/api/reveal` dışındaki API yanıtlarında yoktur. Pembe ve mavi final aynı kodla, aynı dosyada gelir.
  Dosya adlarından ya da ağ trafiğinden ipucu çıkmaz.
- **Veritabanında şifreli:** `gender_enc` AES-256-GCM ile şifrelenir. Anahtar (`GENDER_ENC_KEY`)
  yalnızca Vercel'dedir. Düz metin her zaman 16 bayta tamamlanır, bu yüzden Kız ve Erkek kayıtlarının
  şifreli uzunlukları aynıdır. `guests` tablosunda bilerek “tahmini doğru mu” sütunu yok, olsaydı cinsiyet
  oradan çıkarılabilirdi.
- **RLS:** Tablolarda RLS açık, hiç politika yok. `anon` ve `authenticated` rollerinin yetkileri geri
  alınmıştır. Tablolara yalnızca sunucu, service/secret anahtarla erişir.
- **İmzalı ilerleme jetonu (HMAC):** Her kilit sunucudan imzalı bir jetonla açılır. `/api/reveal`
  yalnızca 4 kilidin geçerli jetonu varsa ve açılış saati geçmişse cevap verir. Kilit atlama, jeton
  değiştirme ve aşırı hızlı bitirme reddedilir. Yarışma cevapları ve şifre sırası sunucuda kontrol edilir.
- **Ebeveyn paneli:** PIN, scrypt ile hash'lenir. 5 hatalı denemede panel 10 dakika kilitlenir.
  Cinsiyeti değiştirmek için PIN yeniden istenir. Panel cinsiyeti asla göstermez, yalnızca “ayarlandı ✓” yazar.
- Loglarda ve hata mesajlarında cinsiyet yazdırılmaz.

> ⚠️ **Önemli:** Kurulum yapılmadan önce `/ebeveyn` sayfasını ilk açan kişi PIN'i belirler. Linki
> **önce yalnızca kardeşine** gönder. Kurulum bitince herkesle paylaşılabilir.

---

## En kolay yol: GitHub Pages (tek dosya, sunucusuz)

`github-pages/index.html` tek başına çalışan hazır dosyadır (yeniden üretmek için: `npm run build:static`).

1. github.com → sağ üstte **+** → **New repository** → ad: `leylek` → **Public** → **Create repository**.
2. Açılan sayfada **uploading an existing file** → `index.html` dosyasını sürükle → **Commit changes**.
3. **Settings → Pages** → *Source*: **Deploy from a branch** → *Branch*: **main** / **(root)** → **Save**.
4. 1–2 dakika sonra adres hazır: `https://<kullanıcı-adın>.github.io/leylek/`
5. Anne/baba bu adresi açar → **Kurulumu Yap** → ad → cinsiyet → açılış zamanı → **Linki oluştur** →
   **WhatsApp'ta paylaş**. Arkadaşlara giden link `…#k=…` ile biten **özel linktir**; çıplak adres kurulum sayfasıdır.

Bu sürümde cinsiyet şifrelenmiş olarak paylaşım linkinin içinde taşınır: linke ya da sayfa koduna bakan kişi
cinsiyeti göremez, Kız/Erkek linkleri aynı uzunluktadır. Ancak sunucu olmadığı için çözme kodu sayfadadır; kararlı bir
yazılımcı kodu inceleyerek çözebilir. Ebeveyn paneli ve “herkesin tahminleri” grafiği bu sürümde yoktur. Tam gizlilik
ve panel için aşağıdaki Vercel + Supabase yolunu kullanın.

## Yayına alma: Vercel + Supabase (tam sürüm, ≈10 dakika)

1. **Vercel'e proje ekle:** <https://vercel.com/new> → GitHub ile giriş → `shortlist` deposunu **Import**.
   - **Root Directory** → **Edit** → `bebek-surprizi` seç. Framework otomatik **Vite** gelir.
   - **Deploy**'a bas. İlk açılışta sayfa *“Kurulum eksik…”* diyecek; bu normal, veritabanı henüz yok.
2. **Veritabanını bağla:** Vercel'de projeye gir → **Storage** sekmesi → **Create Database** → **Supabase**.
   - Bölge: **Frankfurt (eu-central-1)**. Projeye bağla (**Connect Project**), tüm ortamlar seçili kalsın.
   - Bu adım `SUPABASE_URL` ve `SUPABASE_SERVICE_ROLE_KEY` değişkenlerini **kendisi ekler**.
3. **Tabloları kur:** Storage'daki Supabase kartından **Open in Supabase** → sol menüde **SQL Editor**
   → `supabase/schema.sql` dosyasının tamamını yapıştır → **Run**. “Success. No rows returned” görmelisin.
4. **Yeniden yayınla:** Vercel → **Deployments** → en üstteki → **⋯** → **Redeploy**.
   (Ortam değişkenleri yalnızca yeni yayında devreye girer.)
5. **Kontrol:** `https://<proje>.vercel.app` açılınca “Sana küçük bir sürpriz hazırladım!” ekranı gelir.
6. **Kardeşin kursun:** “Kurulumu Yap” → ad → cinsiyet → açılış zamanı → (isteğe bağlı sorular) → PIN.
   Sonra panelden **“WhatsApp'ta paylaş”**.

> İsteğe bağlı: `GENDER_ENC_KEY` ve `TOKEN_SECRET` (her biri `openssl rand -base64 32`) eklenmezse sunucudaki
> Supabase gizli anahtarından türetilir. Supabase anahtarı ileride yenilenirse kayıtlı cinsiyet çözülemez;
> anne-baba panelden yeniden seçmelidir.
>
> Supabase'i Vercel dışında kendin açtıysan: Vercel → Settings → Environment Variables'a `SUPABASE_URL`
> ve `SUPABASE_SERVICE_KEY` (service_role / secret anahtar) ekle, sonra 3. ve 4. adımlar aynı.
>
> WhatsApp önizleme görselini önbellekte tutar; görsel güncellenmezse linkin sonuna `?v=2` ekleyerek paylaş.

## Yerelde çalıştırma

```bash
cd bebek-surprizi
npm install
npm run dev          # http://localhost:5173  (Supabase yoksa .data/dev-db.json kullanılır)
```

`.env` dosyası oluşturursan yerelde de Supabase kullanılır.

## Test linki (sunucusuz önizleme)

`npm run build:demo` → `dist-demo/`. API tarayıcıda taklit edilir; kurulum/panel yoktur, açılış her zaman
nötr önizlemedir. Gerçek derlemeye bu kod girmez.

## Testler

```bash
npm run typecheck
npm run test:security              # 27 API güvenlik kontrolü (tarayıcı gerekmez)
npm run dev & npm run test:e2e      # 33 tarayıcı kontrolü, 5 senaryo (Playwright gerekir; .data'yı sıfırlar)
```

E2E senaryoları: (1) kurulumdan önce önizleme, (2) ebeveyn kurulumu, (3) misafirin oyunu bitirmesi,
(4) açılış saatinden önce geri sayım ve saat gelince kendiliğinden açılma, (5) sayfa kaynağında, ağ
yanıtlarında ve localStorage'da oyun bitmeden cinsiyetin görünmemesi.

## Sık sorulanlar

- **Kurulumu sıfırlamak:** Supabase SQL Editor'da `delete from public.events where id = 'main';`
  çalıştır. Misafirler ve sorular da silinir.
- **Cinsiyeti yanlış seçtim:** Panel → “Değiştir” → PIN → yeni seçim.
- **Açılış saatini değiştirmek:** Panel → Ayarlar → Açılış zamanı → Düzenle. Geri sayımdaki misafirler
  yeni saati sayfayı yenileyince görür.
- **İkinci bir bebek / etkinlik:** Veri yapısı `event_id` ile hazır. Ayrı bir Vercel projesinde
  `EVENT_ID=bebek2` vermek yeterli.
