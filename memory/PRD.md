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
- Whisper fallback kodu (yt-dlp + ffmpeg + whisper-1, verbose_json segment timestamp'leri) ✅ — ANCAK YouTube datacenter IP'den medya indirmeyi engelliyor (403 / bot doğrulaması; PO-token bgutil denenip başarısız oldu). Kullanıcı kararı: böyle kalsın. `YTDLP_PROXY` env değişkeni backend/.env'e eklenirse (residential proxy) fallback otomatik devreye girer. Altyazısız videoda net Türkçe 422 mesajı dönüyor.
- Test: 12/12 backend pytest, frontend tüm akışlar geçti (iteration_1.json)

## Backlog
- P1: Whisper fallback'i aktifleştirme — residential proxy (YTDLP_PROXY) veya kullanıcı cookies.txt gerektiriyor
- P1: Geçmiş/History ekranı (daha önce özetlenen videolar)
- P2: PWA + Web Share Target ("Share to" hedefi olarak kayıt)
- P2: Rate limiting / abuse koruması
- P2: GridFS'e geçiş (çok uzun sesler için)
