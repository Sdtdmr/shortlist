"""Backend tests for Öze YouTube summarizer API."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://speak-to-summary-1.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

CACHED_VIDEO_ID = "jNQXAC9IVRw"  # already cached per main agent
CACHED_URL = f"https://www.youtube.com/watch?v={CACHED_VIDEO_ID}"
# Fresh short captioned video (TED-Ed ~4 min, has captions)
FRESH_URL = "https://www.youtube.com/watch?v=UF8uR6Z6KLc"  # Steve Jobs Stanford - has captions, but long. Let's use TED-Ed short.
FRESH_URL = "https://www.youtube.com/watch?v=arj7oStGLkU"  # TED-Ed short


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# --- Health ---
def test_root(session):
    r = session.get(f"{API}/")
    assert r.status_code == 200
    assert "message" in r.json()


# --- POST /api/videos ---
def test_videos_cached(session):
    r = session.post(f"{API}/videos", json={"url": CACHED_URL}, timeout=30)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["video_id"] == CACHED_VIDEO_ID
    assert d["title"]
    assert d["thumbnail"].startswith("http")
    assert "channel" in d


def test_videos_invalid_url(session):
    r = session.post(f"{API}/videos", json={"url": "not a youtube link"}, timeout=15)
    assert r.status_code == 400
    assert "Geçersiz" in r.json()["detail"]


def test_videos_no_captions(session):
    # Random-ish 11-char ID unlikely to exist / have captions
    r = session.post(f"{API}/videos", json={"url": "https://www.youtube.com/watch?v=aaaaaaaaaaa"}, timeout=60)
    assert r.status_code == 422
    assert "altyazı" in r.json()["detail"].lower() or "transkript" in r.json()["detail"].lower()


# --- Summarize ---
def test_summarize_cached(session):
    r = session.post(f"{API}/videos/{CACHED_VIDEO_ID}/summarize", timeout=120)
    assert r.status_code == 200, r.text
    d = r.json()
    assert isinstance(d["summary"], str) and len(d["summary"]) > 50
    assert "\n" not in d["summary"].strip() or d["summary"].count("\n") <= 1  # single paragraph
    assert 1 <= len(d["chapters"]) <= 8
    for ch in d["chapters"]:
        assert "title" in ch and "start_seconds" in ch and "description" in ch
        assert isinstance(ch["start_seconds"], int)


def test_summarize_second_call_cached(session):
    r = session.post(f"{API}/videos/{CACHED_VIDEO_ID}/summarize", timeout=30)
    assert r.status_code == 200
    assert r.json().get("cached") is True


def test_summarize_missing_video(session):
    r = session.post(f"{API}/videos/zzzzzzzzzzz/summarize", timeout=15)
    assert r.status_code == 404


# --- TTS ---
def test_tts_cached(session):
    r = session.post(f"{API}/videos/{CACHED_VIDEO_ID}/tts", timeout=60)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["audio_url"] == f"/api/audio/{CACHED_VIDEO_ID}.mp3"


def test_tts_second_call_cached(session):
    r = session.post(f"{API}/videos/{CACHED_VIDEO_ID}/tts", timeout=30)
    assert r.status_code == 200
    assert r.json().get("cached") is True


def test_get_audio(session):
    r = session.get(f"{API}/audio/{CACHED_VIDEO_ID}.mp3", timeout=30)
    assert r.status_code == 200
    assert r.headers.get("content-type") == "audio/mpeg"
    assert len(r.content) > 1000


def test_get_audio_not_found(session):
    r = session.get(f"{API}/audio/zzzzzzzzzzz.mp3", timeout=15)
    assert r.status_code == 404


# --- Fresh video full flow (optional, expensive) ---
def test_fresh_video_full_flow(session):
    r = session.post(f"{API}/videos", json={"url": FRESH_URL}, timeout=60)
    if r.status_code == 422:
        pytest.skip("Fresh video has no captions in test env")
    assert r.status_code == 200, r.text
    vid = r.json()["video_id"]

    r2 = session.post(f"{API}/videos/{vid}/summarize", timeout=180)
    assert r2.status_code == 200, r2.text
    d = r2.json()
    assert d["summary"]
    assert len(d["chapters"]) >= 1

    r3 = session.post(f"{API}/videos/{vid}/tts", timeout=60)
    assert r3.status_code == 200

    r4 = session.get(f"{BASE_URL}{r3.json()['audio_url']}", timeout=30)
    assert r4.status_code == 200
    assert r4.headers.get("content-type") == "audio/mpeg"
