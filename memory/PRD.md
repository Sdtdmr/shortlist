# Öze — Sürüşte Video Özeti Uygulaması

## Problem Statement (Original)
Kullanıcı araba kullanırken YouTube içeriği tüketiyor; uzun videolarda aradığı bilgi içeriye gömülü. Uygulama: YouTube linki yapıştırılır, backend transkripti otomatik çeker, Claude ile "sonucu en başta veren" 150-180 kelimelik TEK Türkçe sesli özet + zaman damgalı tıklanabilir bölümler üretilir, doğal TTS ile seslendirilir. CORS proxy YASAK (gerçek backend), Web Speech API YASAK (gerçek TTS).

## User Choices
- LLM: Claude Sonnet 4.6 via Emergent Universal Key
- TTS: OpenAI TTS (tts-1-hd, voice: coral) via Emergent Universal Key
- Whisper fallback (altyazısız videolar): ertelendi (backlog)
- Özet dili: her zaman Türkçe

## Architecture
- **Backend**: FastAPI (/app/backend/server.py), MongoDB (videos + audio collections, video_id keyed cache)
  - POST /api/videos — link → video_id çıkar, oEmbed meta, youtube-transcript-api ile transkript (tr/en öncelik, fallback ilk mevcut dil)
  - POST /api/videos/{id}/summarize — Claude Sonnet 4.6, JSON {summary, chapters[{title,start_seconds,description}]}, cache'li
  - POST /api/videos/{id}/tts — OpenAI tts-1-hd coral, mp3 bytes Mongo'da, cache'li
  - GET /api/audio/{id}.mp3 — audio/mpeg servis
- **Frontend**: React, dark automotive tema (#0B0C10 + amber #F59E0B), Outfit/Inter fontları, mobil öncelikli
  - App.js (akış), components/: AudioPlayer (play/pause, waveform, 0.85x-1.5x hız, slider), ChapterList (YouTube t=Ns linkleri), LoadingSteps (3 adımlı Türkçe durum), SummaryCard (kopyala + font boyutu), VideoHeader

## Implemented (June 2026)
- Uçtan uca akış: link → transkript → Türkçe özet + bölümler → mp3 → oynatıcı ✅
- Cache (transkript, özet, ses) video_id bazlı ✅
- Türkçe hata mesajları (geçersiz link 400, altyazısız video 422) ✅
- Whisper fallback kodu (yt-dlp + ffmpeg + whisper-1, verbose_json segment timestamp'leri) ✅
- **Proxy entegrasyonu (backend)**: `WEBSHARE_PROXY_USERNAME`/`WEBSHARE_PROXY_PASSWORD` env → youtube-transcript-api WebshareProxyConfig + yt-dlp rotating endpoint. Kod hazır ve devrede. ⚠️ Kullanıcının mevcut Webshare paketi **datacenter** tipinde; YouTube bunu da engelliyor (RequestBlocked/IpBlocked). Kütüphane **Residential** tier şart koşuyor. Kalıcı çözüm: Webshare Residential paketi (aynı hesap yükseltilirse kod otomatik çalışır).
- **Sürüş Modu ekranı (June 2026)**: Tam ekran koyu overlay (framer-motion spring), dev oynat/duraklat, ±15sn atlama, ilerleme çubuğu + süre, hız seçici (0.85x-1.5x). Ses kontrolü `useAudioController` hook'u ile App seviyesinde paylaşımlı. ✅
- **Residential proxy (June 2026)**: Webshare **Residential** (username `...residential-de-3`, endpoint `p.webshare.io:80`, `-rotate` EKSİZ) → `GenericProxyConfig`. Transkript + yt-dlp artık gerçek ev IP'sinden geçiyor, YouTube engeli aşıldı. Cache'te olmayan videolar baştan sona işleniyor. ✅ (.env: WEBSHARE_PROXY_USERNAME/PASSWORD/ENDPOINT)
- **Ses endpoint Range desteği (June 2026)**: GET /api/audio/{id}.mp3 artık HTTP Range (206 Partial Content + Accept-Ranges/Content-Range) ve HEAD destekliyor. Bu, sürüş modunda ±15sn sarma butonlarının başa dönme hatasının KÖK NEDENİYDİ — düzeltildi. `<audio preload="auto">`. ✅ (testing agent iteration_3 ile doğrulandı)
- **TTS sesi**: OpenAI `tts-1-hd` voice **nova** (önceki `coral` robotik bulundu). Emergent key ile çalışıyor. Not: Kullanıcı ileride daha doğal ses isterse Gemini TTS (Zephyr, ayrı GEMINI_API_KEY gerekir) veya ElevenLabs seçeneği var.
- **Özet prompt'u**: Özel isim/ürün/model adı + sürüm numaralarının (örn. "Fable 5.1") transkriptteki gibi birebir korunması eklendi (Claude'un tanıdık isimle karıştırma/uydurma eğilimini engellemek için).
- Test: 12/12 backend pytest; frontend akışları + sürüş modu sarma (iteration_3.json) geçti.

## Backlog
- P1: Daha doğal ses — Gemini TTS (Zephyr, GEMINI_API_KEY) veya ElevenLabs (kullanıcı henüz (c) OpenAI nova'yı seçti)
- P1: Geçmiş/History ekranı (daha önce özetlenen videolar)
- P2: Otomatik oynatma (özet üretilince ses kendiliğinden başlasın)
- P2: PWA + Web Share Target ("Share to" hedefi olarak kayıt)
- P2: Rate limiting / abuse koruması
- P2: GridFS'e geçiş (çok uzun sesler için)
