# shortList — Sürüşte Video Özeti Uygulaması (eski adı: Öze)

## Problem Statement (Original)
Kullanıcı araba kullanırken YouTube içeriği tüketiyor; uzun videolarda aradığı bilgi içeriye gömülü. Uygulama: YouTube linki yapıştırılır, backend transkripti otomatik çeker, Claude ile "sonucu en başta veren" 150-180 kelimelik TEK Türkçe sesli özet + zaman damgalı tıklanabilir bölümler üretilir, doğal TTS ile seslendirilir. CORS proxy YASAK (gerçek backend), Web Speech API YASAK (gerçek TTS).

## User Choices
- LLM (özet): Claude Sonnet 4.6 via Emergent Universal Key
- TTS: **Google Gemini TTS** (gemini-2.5-flash-preview-tts, voice **Zephyr**) via ayrı GEMINI_API_KEY (backend/.env). PCM → mp3 (ffmpeg). Türkçe telaffuz/doğallık talimatı prompt'ta.
- Whisper fallback (altyazısız videolar): kod hazır, residential proxy ile
- Özet dili: her zaman Türkçe

## Architecture
- **Backend**: FastAPI (/app/backend/server.py), MongoDB (videos + audio collections, video_id keyed cache)
  - GET /api/history — özetlenmiş videolar listesi (created_at desc, max 50)
  - GET /api/videos/{id} — kayıtlı özet+bölüm+has_audio (Geçmiş'ten yeniden açmak için)
  - POST /api/videos — link → video_id, oEmbed meta, transkript (residential proxy)
  - POST /api/videos/{id}/summarize — Claude Sonnet 4.6, JSON {summary, chapters}, cache'li
  - POST /api/videos/{id}/tts — Gemini TTS Zephyr, mp3 Mongo'da, cache'li
  - GET/HEAD /api/audio/{id}.mp3 — audio/mpeg, HTTP Range (206) destekli
- **Frontend**: React, dark automotive tema (#0B0C10 + amber #F59E0B), mobil öncelikli
  - App.js (akış + Geçmiş), useAudioController (paylaşımlı ses), components/: AudioPlayer, DrivingMode (sürüş modu), History (geçmiş listesi), ChapterList, LoadingSteps, SummaryCard, VideoHeader

## Implemented (June 2026)
- Uçtan uca akış: link → transkript → Türkçe özet + bölümler → mp3 → oynatıcı ✅
- Cache (transkript, özet, ses) video_id bazlı ✅
- Türkçe hata mesajları (geçersiz link 400, altyazısız video 422) ✅
- Whisper fallback kodu (yt-dlp + ffmpeg + whisper-1, verbose_json segment timestamp'leri) ✅
- **Proxy entegrasyonu (backend)**: `WEBSHARE_PROXY_USERNAME`/`WEBSHARE_PROXY_PASSWORD` env → youtube-transcript-api WebshareProxyConfig + yt-dlp rotating endpoint. Kod hazır ve devrede. ⚠️ Kullanıcının mevcut Webshare paketi **datacenter** tipinde; YouTube bunu da engelliyor (RequestBlocked/IpBlocked). Kütüphane **Residential** tier şart koşuyor. Kalıcı çözüm: Webshare Residential paketi (aynı hesap yükseltilirse kod otomatik çalışır).
- **Sürüş Modu ekranı (June 2026)**: Tam ekran koyu overlay (framer-motion spring), dev oynat/duraklat, ±15sn atlama, ilerleme çubuğu + süre, hız seçici (0.85x-1.5x). Ses kontrolü `useAudioController` hook'u ile App seviyesinde paylaşımlı. ✅
- **Residential proxy (June 2026)**: Webshare **Residential** (username `...residential-de-3`, endpoint `p.webshare.io:80`, `-rotate` EKSİZ) → `GenericProxyConfig`. Transkript + yt-dlp artık gerçek ev IP'sinden geçiyor, YouTube engeli aşıldı. Cache'te olmayan videolar baştan sona işleniyor. ✅ (.env: WEBSHARE_PROXY_USERNAME/PASSWORD/ENDPOINT)
- **Ses endpoint Range desteği (June 2026)**: GET /api/audio/{id}.mp3 artık HTTP Range (206 Partial Content + Accept-Ranges/Content-Range) ve HEAD destekliyor. Bu, sürüş modunda ±15sn sarma butonlarının başa dönme hatasının KÖK NEDENİYDİ — düzeltildi. `<audio preload="auto">`. ✅ (testing agent iteration_3 ile doğrulandı)
- **TTS sesi (June 2026)**: OpenAI'dan **Google Gemini TTS'e** geçildi (gemini-2.5-flash-preview-tts, voice **Zephyr**) — çok daha doğal/insansı, robotik değil. PCM→mp3 ffmpeg ile. Prompt'ta Türkçe telaffuz + doğal ton talimatı (kullanıcının telaffuz uyarısı için). Süre ~30-40s/istek. GEMINI_API_KEY backend/.env. ✅
- **Özet kalitesi (June 2026)**: SYSTEM_PROMPT yeniden yazıldı — önce ana tez/merkezi fikir, sonra en önemli 2-4 destekleyici nokta + somut örnek/rakam; yüzeysel/rastgele cümle seçimi yerine öz bilgi. 160-200 kelime. (Kullanıcı "çok basit kalıyor" geri bildirimi için.) ✅
- **Geçmiş ekranı (June 2026)**: GET /api/history + GET /api/videos/{id}. İdle ekranda geçmiş listesi (thumbnail+başlık+kanal), dokununca kayıtlı özet+ses tek dokunuşla açılıyor. History.jsx. ✅ (testing agent iteration_4 %100)
- **Rebrand + PWA (June 2026)**: Uygulama adı **shortList** oldu (header logo+isim, title, manifest, iOS meta). Özel logo (ses dalgası→liste, amber/dark) public/logo192-512, apple-touch-icon. manifest.json (standalone, portrait, theme #0B0C10). iOS için apple-mobile-web-app-capable + status-bar + safe-area (env inset) padding. iPhone Safari → "Ana Ekrana Ekle" ile tam ekran kurulabilir mobil app. Prodüksiyon build: /app/shortList-pwa-build.zip. ✅
- Test: 13/13 backend pytest; frontend geçmiş + sürüş modu + ses akışları (iteration_3, iteration_4) geçti.

## Backlog
- P1: Geçmişte video silme / arama
- P2: Otomatik oynatma (özet üretilince ses kendiliğinden başlasın)
- P2: TTS hız/gecikme optimizasyonu (Gemini ~30-40s) — arka planda üretim / streaming
- P2: PWA + Web Share Target ("Share to" hedefi olarak kayıt)
- P2: Rate limiting / abuse koruması
- P2: GridFS'e geçiş (çok uzun sesler için)
