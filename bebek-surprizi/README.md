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

## 1) Supabase kurulumu

1. <https://supabase.com> → **New project**. Bölge olarak **Frankfurt (eu-central-1)** seç, Türkiye'ye yakındır.
2. Sol menü → **SQL Editor** → `supabase/schema.sql` dosyasının tamamını yapıştır → **Run**.
3. **Project Settings → API** (yeni panelde **API Keys**):
   - **Project URL** → `SUPABASE_URL`
   - **service_role** anahtarı (ya da yeni **secret** anahtar, `sb_secret_…`) → `SUPABASE_SERVICE_KEY`
   - `anon` / `publishable` anahtarına **gerek yok**. Tarayıcı Supabase'e hiç bağlanmaz.

## 2) Ortam değişkenleri (`.env.example`)

| Değişken | Açıklama |
|---|---|
| `SUPABASE_URL` | Supabase proje adresi |
| `SUPABASE_SERVICE_KEY` | service_role / secret anahtar (yalnızca sunucuda) |
| `GENDER_ENC_KEY` | Cinsiyet şifreleme anahtarı, en az 32 karakter. Üret: `openssl rand -base64 32` |
| `TOKEN_SECRET` | Jeton imzalama anahtarı, en az 32 karakter. Üret: `openssl rand -base64 32` |
| `SITE_URL` | İsteğe bağlı. Özel alan adı kullanırsan, örn. `https://bebek.example.com` |
| `EVENT_ID` | İsteğe bağlı, varsayılan `main` |

> `openssl` yoksa: <https://generate-random.org/api-key-generator> gibi bir araçla 40+ karakterlik
> rastgele iki dize üretip kullanabilirsin. `GENDER_ENC_KEY` kurulumdan sonra değişirse kayıtlı cinsiyet
> çözülemez, anne-babanın panelden yeniden seçmesi gerekir.

## 3) Vercel'e deploy (adım adım)

1. Kodu GitHub'a gönder. Bu klasör `bebek-surprizi/` alt klasöründe.
2. <https://vercel.com/new> → GitHub deposunu **Import** et.
3. **Root Directory** → `bebek-surprizi` seç. *Framework Preset* otomatik olarak **Vite** gelir,
   Build Command `npm run build`, Output `dist`.
4. **Environment Variables** bölümüne yukarıdaki 4 zorunlu değişkeni ekle
   (`SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `GENDER_ENC_KEY`, `TOKEN_SECRET`).
5. **Deploy**. Bir dakika içinde `https://<proje>.vercel.app` hazır olur.
6. (Önerilir) **Settings → Functions → Function Region** → **Frankfurt (fra1)**, Supabase ile aynı bölge.
7. Linki **önce kardeşine** gönder. Ana sayfa onu karşılar; “Oyunu Dene” ile önizler, “Kurulumu Yap”
   ile cinsiyeti kendisi ayarlar.
8. Kurulumdan sonra anne-baba panelindeki **“WhatsApp'ta paylaş”** butonuyla herkese gönderilir.
   WhatsApp önizlemesi nötrdür: “Bir sır var... 🎁”.

> Değişken ekledikten ya da değiştirdikten sonra Vercel'de **Redeploy** gerekir.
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
