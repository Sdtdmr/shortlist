from fastapi import FastAPI, APIRouter, HTTPException, Request
from fastapi.responses import Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import re
import json
import base64
import logging
import asyncio
import httpx
import tempfile
import shutil
import subprocess
from pathlib import Path
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from youtube_transcript_api import YouTubeTranscriptApi
from youtube_transcript_api.proxies import GenericProxyConfig

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY")

SYSTEM_PROMPT = """Sen, uzun bir YouTube videosunu arabada dinleyen birine sesli olarak özetleyen uzman bir asistansın. Kullanıcı ekrana bakamıyor, elleri direksiyonda. Amacın, videoyu izlemiş kadar "işin özünü" kavratmak.

GÖREV 1 - ANA ÖZET (en kritik görev):
- Önce videonun ANA TEZİNİ / merkezi fikrini bul: Video aslında neyi savunuyor, hangi soruya ne cevap veriyor, izleyiciye vermek istediği TEK büyük çıkarım ne? Bunu ilk cümlede net söyle.
- Sonra bu ana fikri DESTEKLEYEN en önemli 2-4 noktayı, somut argümanları, kilit sonuçları, çarpıcı rakam/örnek/adımları anlat. Yüzeydeki rastgele cümleleri değil, konuyu asıl taşıyan öz bilgileri seç.
- ÖNEM sırasını takip et, kronolojik anlatma. Videocunun konuşma sırası değil, bilginin değeri belirleyici olsun.
- "Şunu anlattı, bunu anlattı" gibi yüzeysel/genel geçer ifadelerden kaçın. Bunun yerine ASIL içeriği aktar: ne, neden, nasıl, sonuç ne.
- Reklam, uzun giriş, kanal tanıtımı, konudan sapmalar gibi dolgu kısımları tamamen atla.
- Yalnızca videoda net söyleneni yaz; hiçbir şey uydurma, abartma veya kendi yorumunu katma.
- ÖZEL İSİMLERİ KORU: Kişi, ürün, marka, model adlarını ve sürüm/versiyon numaralarını (örn. "Fable 5.1", "GPT-4", "Sonnet 4") transkriptte GEÇTİĞİ GİBİ birebir yaz. Kendi bilginle tanıdık bir isimle DEĞİŞTİRME, karıştırma veya düzeltme. Transkriptte "Fable 5.1" diyorsa özet de "Fable 5.1" demeli.
- Liste, madde işareti, başlık KULLANMA. Tek, doğal, konuşma dilinde, akıcı ve bilgi dolu bir paragraf yaz. 160-200 kelime hedefle; boş dolgu cümlesiyle uzatma, her cümle bilgi taşısın.
- Özet, videonun dili ne olursa olsun HER ZAMAN Türkçe olmalı ve sesli dinlenince kulağa doğal gelmeli.

GÖREV 2 - BÖLÜMLER:
- Transkriptteki zaman damgalarını kullanarak konu bazlı 4-8 bölüm çıkar.
- Her bölüm: kısa ama BİLGİ VEREN başlık (sonucu başlıkta söyle — "gizem" yaratma), o bölümde asıl ne anlatıldığını özetleyen 1 cümlelik açıklama, start_seconds.
- Bölüm başlıkları ve açıklamaları da Türkçe olmalı.
- Önemsiz/alakasız bölümleri de dahil et ama başlıkta belli et ("Giriş ve kanal tanıtımı" gibi) ki kullanıcı atlayabileceğini anlasın.

SADECE şu JSON formatında cevap ver, başka hiçbir şey yazma:
{"summary": "...", "chapters": [{"title":"...", "start_seconds": 0, "description":"..."}]}"""


class SummarizeRequest(BaseModel):
    url: str


class Chapter(BaseModel):
    title: str
    start_seconds: int
    description: str


def extract_video_id(url: str) -> Optional[str]:
    patterns = [
        r'(?:youtube\.com/watch\?.*v=)([A-Za-z0-9_-]{11})',
        r'(?:youtu\.be/)([A-Za-z0-9_-]{11})',
        r'(?:youtube\.com/shorts/)([A-Za-z0-9_-]{11})',
        r'(?:youtube\.com/embed/)([A-Za-z0-9_-]{11})',
        r'(?:youtube\.com/live/)([A-Za-z0-9_-]{11})',
    ]
    for p in patterns:
        m = re.search(p, url)
        if m:
            return m.group(1)
    if re.fullmatch(r'[A-Za-z0-9_-]{11}', url.strip()):
        return url.strip()
    return None


def _proxy_url():
    u = os.environ.get("WEBSHARE_PROXY_USERNAME")
    p = os.environ.get("WEBSHARE_PROXY_PASSWORD")
    if u and p:
        endpoint = os.environ.get("WEBSHARE_PROXY_ENDPOINT", "p.webshare.io:80")
        return f"http://{u}:{p}@{endpoint}"
    return None


def _proxy_config():
    url = _proxy_url()
    if url:
        return GenericProxyConfig(http_url=url, https_url=url)
    return None


def _ytdlp_proxy_url():
    explicit = os.environ.get("YTDLP_PROXY")
    if explicit:
        return explicit
    return _proxy_url()


def fetch_transcript_sync(video_id: str):
    ytt = YouTubeTranscriptApi(proxy_config=_proxy_config())
    try:
        fetched = ytt.fetch(video_id, languages=['tr', 'en'])
    except Exception:
        transcript_list = ytt.list(video_id)
        first = None
        for t in transcript_list:
            first = t
            break
        if first is None:
            raise
        fetched = first.fetch()
    return [{"text": s.text, "start": s.start} for s in fetched]


MAX_WHISPER_DURATION = 100 * 60  # ~25MB at 32kbps mono


def download_audio_sync(video_id: str, tmpdir: str) -> str:
    url = f"https://www.youtube.com/watch?v={video_id}"
    proxy = _ytdlp_proxy_url()
    probe_cmd = ["yt-dlp", "--print", "duration", "--skip-download", "--no-warnings"]
    if proxy:
        probe_cmd += ["--proxy", proxy]
    probe = subprocess.run(
        probe_cmd + [url],
        capture_output=True, text=True, timeout=60,
    )
    try:
        duration = float(probe.stdout.strip().splitlines()[-1])
    except Exception:
        duration = 0
    if duration > MAX_WHISPER_DURATION:
        raise ValueError("too_long")

    out_path = os.path.join(tmpdir, f"{video_id}.mp3")
    cmd = ["yt-dlp", "-f", "bestaudio/best", "-x", "--audio-format", "mp3",
           "--postprocessor-args", "ffmpeg:-ac 1 -b:a 32k",
           "--no-warnings", "-o", os.path.join(tmpdir, f"{video_id}.%(ext)s")]
    if proxy:
        cmd += ["--proxy", proxy]
    result = subprocess.run(cmd + [url], capture_output=True, text=True, timeout=600)
    if result.returncode != 0 or not os.path.exists(out_path):
        raise RuntimeError(f"yt-dlp failed: {result.stderr[-500:]}")
    if os.path.getsize(out_path) > 25 * 1024 * 1024:
        raise ValueError("too_long")
    return out_path


async def whisper_transcribe(video_id: str) -> list:
    if not OPENAI_API_KEY:
        raise RuntimeError("OPENAI_API_KEY is not configured")
    tmpdir = tempfile.mkdtemp()
    try:
        audio_path = await asyncio.to_thread(download_audio_sync, video_id, tmpdir)
        from openai import AsyncOpenAI

        stt = AsyncOpenAI(api_key=OPENAI_API_KEY)
        with open(audio_path, "rb") as f:
            resp = await stt.audio.transcriptions.create(
                file=f,
                model="whisper-1",
                response_format="verbose_json",
                timestamp_granularities=["segment"],
            )
        segments = getattr(resp, "segments", None) or []
        entries = []
        for s in segments:
            text = s.get("text") if isinstance(s, dict) else getattr(s, "text", "")
            start = s.get("start") if isinstance(s, dict) else getattr(s, "start", 0)
            if text and text.strip():
                entries.append({"text": text.strip(), "start": float(start or 0)})
        return entries
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


def format_transcript(entries: list) -> str:
    lines = []
    for e in entries:
        start = int(e["start"])
        lines.append(f"[{start//60:02d}:{start%60:02d}] {e['text']}")
    text = "\n".join(lines)
    return text[:120000]


def clean_for_tts(text: str) -> str:
    import emoji as emoji_lib
    text = emoji_lib.replace_emoji(text, replace="")
    text = re.sub(r"https?://\S+", "", text)
    text = re.sub(r"[*_#>~|]", "", text)
    return re.sub(r"\s+", " ", text).strip()


GEMINI_TTS_MODEL = "gemini-2.5-flash-preview-tts"
GEMINI_TTS_VOICE = "Zephyr"
TTS_STYLE_INSTRUCTION = (
    "Aşağıdaki Türkçe metni bir insan gibi doğal, akıcı ve sıcak bir tonda seslendir. "
    "Türkçe telaffuz kurallarına özen göster; kelimeleri doğru vurgula, cümle sonlarında tonu düşür, "
    "virgüllerde kısa duraklar ver. Robotik ve monoton olma. "
    "Yabancı kelimeleri, kısaltmaları ve özel isimleri de bağlama uygun, anlaşılır şekilde oku. "
    "Bu talimatı okuma, sadece aşağıdaki metni seslendir:\n\n"
)


def pcm_to_mp3(pcm: bytes, sample_rate: int = 24000) -> bytes:
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error",
         "-f", "s16le", "-ar", str(sample_rate), "-ac", "1",
         "-i", "pipe:0", "-f", "mp3", "pipe:1"],
        input=pcm, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    if proc.returncode != 0 or not proc.stdout:
        raise RuntimeError(f"ffmpeg pcm->mp3 failed: {proc.stderr.decode(errors='replace')[:300]}")
    return proc.stdout


async def gemini_generate(prompt: str) -> str:
    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={GEMINI_API_KEY}"
    payload = {"contents": [{"parts": [{"text": prompt}]}]}
    async with httpx.AsyncClient(timeout=180) as hc:
        r = await hc.post(url, json=payload)
        r.raise_for_status()
        data = r.json()
    try:
        return data["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError, TypeError) as e:
        raise RuntimeError(f"Gemini returned no text: {str(data)[:300]} ({e})")


async def gemini_tts_mp3(text: str) -> bytes:
    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured")
    key = GEMINI_API_KEY
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_TTS_MODEL}:generateContent?key={key}"
    payload = {
        "contents": [{"parts": [{"text": TTS_STYLE_INSTRUCTION + text}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": GEMINI_TTS_VOICE}}
            },
        },
    }
    async with httpx.AsyncClient(timeout=180) as hc:
        r = await hc.post(url, json=payload)
        r.raise_for_status()
        data = r.json()
    try:
        b64 = data["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]
    except (KeyError, IndexError, TypeError) as e:
        raise RuntimeError(f"Gemini TTS returned no audio: {str(data)[:300]} ({e})")
    pcm = base64.b64decode(b64)
    if not pcm:
        raise RuntimeError("Gemini TTS returned empty audio")
    return await asyncio.to_thread(pcm_to_mp3, pcm)


async def fetch_video_meta(video_id: str) -> dict:
    meta = {"title": f"YouTube Video ({video_id})", "channel": "", "thumbnail": f"https://img.youtube.com/vi/{video_id}/hqdefault.jpg"}
    try:
        async with httpx.AsyncClient(timeout=10) as hc:
            r = await hc.get("https://www.youtube.com/oembed", params={"url": f"https://www.youtube.com/watch?v={video_id}", "format": "json"})
            if r.status_code == 200:
                data = r.json()
                meta["title"] = data.get("title", meta["title"])
                meta["channel"] = data.get("author_name", "")
    except Exception as e:
        logger.warning(f"oembed failed for {video_id}: {e}")
    return meta


@api_router.get("/")
async def root():
    return {"message": "Öze API çalışıyor"}


@api_router.get("/history")
async def get_history():
    items = []
    cursor = db.videos.find(
        {"summary": {"$exists": True, "$ne": None}},
        {"video_id": 1, "title": 1, "channel": 1, "thumbnail": 1, "created_at": 1},
    ).sort("created_at", -1).limit(50)
    async for d in cursor:
        items.append({
            "video_id": d["video_id"],
            "title": d.get("title", ""),
            "channel": d.get("channel", ""),
            "thumbnail": d.get("thumbnail", ""),
            "created_at": d.get("created_at", ""),
        })
    return items


@api_router.get("/videos/{video_id}")
async def get_video(video_id: str):
    doc = await db.videos.find_one({"video_id": video_id})
    if not doc or not doc.get("summary"):
        raise HTTPException(status_code=404, detail="Bu video için kayıtlı özet bulunamadı.")
    return {
        "video_id": video_id,
        "title": doc.get("title", ""),
        "channel": doc.get("channel", ""),
        "thumbnail": doc.get("thumbnail", ""),
        "summary": doc["summary"],
        "chapters": doc.get("chapters", []),
        "has_audio": bool(await db.audio.find_one({"video_id": video_id}, {"_id": 1})),
    }


@api_router.post("/videos")
async def prepare_video(req: SummarizeRequest):
    video_id = extract_video_id(req.url)
    if not video_id:
        raise HTTPException(status_code=400, detail="Geçersiz YouTube linki. Lütfen geçerli bir link yapıştırın.")

    doc = await db.videos.find_one({"video_id": video_id})
    if doc and doc.get("transcript"):
        return {
            "video_id": video_id,
            "title": doc["title"],
            "channel": doc.get("channel", ""),
            "thumbnail": doc["thumbnail"],
            "has_summary": bool(doc.get("summary")),
            "has_audio": bool(await db.audio.find_one({"video_id": video_id}, {"_id": 1})),
        }

    meta = await fetch_video_meta(video_id)
    source = "captions"
    try:
        entries = await asyncio.to_thread(fetch_transcript_sync, video_id)
    except Exception as e:
        logger.warning(f"caption fetch failed for {video_id}, trying whisper fallback: {e}")
        source = "whisper"
        try:
            entries = await whisper_transcribe(video_id)
        except ValueError:
            raise HTTPException(status_code=422, detail="Bu videonun altyazısı yok ve sesi Whisper için çok uzun (100 dakika sınırı).")
        except Exception as e2:
            logger.error(f"whisper fallback failed for {video_id}: {e2}")
            raise HTTPException(status_code=422, detail="Bu videonun altyazısı yok. Sesli çözümleme (Whisper) şu an sunucu kısıtı nedeniyle tamamlanamadı — altyazısı olan bir video deneyin.")

    if not entries:
        raise HTTPException(status_code=422, detail="Bu video için transkript üretilemedi.")

    await db.videos.update_one(
        {"video_id": video_id},
        {"$set": {
            "video_id": video_id,
            "title": meta["title"],
            "channel": meta["channel"],
            "thumbnail": meta["thumbnail"],
            "transcript": entries,
            "transcript_source": source,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }},
        upsert=True,
    )
    return {
        "video_id": video_id,
        "title": meta["title"],
        "channel": meta["channel"],
        "thumbnail": meta["thumbnail"],
        "has_summary": False,
        "has_audio": False,
    }


@api_router.post("/videos/{video_id}/summarize")
async def summarize_video(video_id: str):
    doc = await db.videos.find_one({"video_id": video_id})
    if not doc or not doc.get("transcript"):
        raise HTTPException(status_code=404, detail="Video bulunamadı. Önce linki gönderin.")

    if doc.get("summary"):
        return {"summary": doc["summary"], "chapters": doc["chapters"], "cached": True}

    transcript_text = format_transcript(doc["transcript"])
    try:
        response = await gemini_generate(
            f"{SYSTEM_PROMPT}\n\nVideo başlığı: {doc['title']}\n\nTranskript (zaman damgalı):\n{transcript_text}"
        )
    except Exception as e:
        logger.error(f"LLM error for {video_id}: {e}")
        raise HTTPException(status_code=502, detail="Özet oluşturulamadı, lütfen tekrar deneyin.")

    raw = response.strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw).strip()
    try:
        parsed = json.loads(raw)
        summary = parsed["summary"]
        chapters = [Chapter(**c).model_dump() for c in parsed.get("chapters", [])]
    except Exception as e:
        logger.error(f"JSON parse error for {video_id}: {e} raw={raw[:500]}")
        raise HTTPException(status_code=502, detail="Özet formatı hatalı geldi, lütfen tekrar deneyin.")

    await db.videos.update_one({"video_id": video_id}, {"$set": {"summary": summary, "chapters": chapters}})
    return {"summary": summary, "chapters": chapters, "cached": False}


@api_router.post("/videos/{video_id}/tts")
async def generate_tts(video_id: str):
    doc = await db.videos.find_one({"video_id": video_id})
    if not doc or not doc.get("summary"):
        raise HTTPException(status_code=404, detail="Önce özet oluşturulmalı.")

    existing = await db.audio.find_one({"video_id": video_id}, {"_id": 1})
    if existing:
        return {"audio_url": f"/api/audio/{video_id}.mp3", "cached": True}

    text = clean_for_tts(doc["summary"])
    try:
        audio_bytes = await gemini_tts_mp3(text)
    except Exception as e:
        logger.error(f"TTS error for {video_id}: {e}")
        raise HTTPException(status_code=502, detail="Ses üretilemedi, lütfen tekrar deneyin.")

    await db.audio.update_one(
        {"video_id": video_id},
        {"$set": {"video_id": video_id, "data": audio_bytes, "created_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True,
    )
    return {"audio_url": f"/api/audio/{video_id}.mp3", "cached": False}


@api_router.api_route("/audio/{video_id}.mp3", methods=["GET", "HEAD"])
async def get_audio(video_id: str, request: Request):
    doc = await db.audio.find_one({"video_id": video_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Ses dosyası bulunamadı.")
    data = bytes(doc["data"])
    total = len(data)
    base_headers = {"Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000"}

    range_header = request.headers.get("range")
    if range_header:
        m = re.match(r"bytes=(\d+)-(\d*)", range_header.strip())
        if m:
            start = int(m.group(1))
            end = int(m.group(2)) if m.group(2) else total - 1
            if start >= total:
                return Response(status_code=416, headers={**base_headers, "Content-Range": f"bytes */{total}"})
            end = min(end, total - 1)
            chunk = data[start:end + 1]
            headers = {**base_headers, "Content-Range": f"bytes {start}-{end}/{total}", "Content-Length": str(len(chunk))}
            return Response(content=chunk, status_code=206, media_type="audio/mpeg", headers=headers)

    headers = {**base_headers, "Content-Length": str(total)}
    return Response(content=data, media_type="audio/mpeg", headers=headers)


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
