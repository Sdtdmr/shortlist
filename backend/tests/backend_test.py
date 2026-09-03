"""Backend tests for Öze YouTube summarizer API (iteration 4).

Covers new endpoints:
  - GET /api/history
  - GET /api/videos/{video_id}
  - GET /api/audio/{id}.mp3 (GET, HEAD, Range 206)
And regressions for /api/videos, summarize, tts using cached video E91bGT9BjYk.
"""
import os
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

CACHED_VIDEO_ID = "E91bGT9BjYk"  # cached: has transcript+summary+audio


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


# --- History ---
def test_history_returns_list(session):
    r = session.get(f"{API}/history", timeout=30)
    assert r.status_code == 200, r.text
    data = r.json()
    assert isinstance(data, list)
    assert len(data) > 0, "History should include at least the cached video"
    item = data[0]
    for key in ["video_id", "title", "channel", "thumbnail", "created_at"]:
        assert key in item, f"missing {key}"
    ids = [x["video_id"] for x in data]
    assert CACHED_VIDEO_ID in ids

    # sort order: most recent first (created_at desc)
    created = [x.get("created_at") or "" for x in data]
    assert created == sorted(created, reverse=True)


# --- GET /api/videos/{id} ---
def test_get_video_cached(session):
    r = session.get(f"{API}/videos/{CACHED_VIDEO_ID}", timeout=30)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["video_id"] == CACHED_VIDEO_ID
    assert isinstance(d["summary"], str) and len(d["summary"]) > 50
    assert isinstance(d["chapters"], list) and len(d["chapters"]) >= 1
    assert isinstance(d["has_audio"], bool)
    for ch in d["chapters"]:
        assert "title" in ch and "start_seconds" in ch and "description" in ch


def test_get_video_not_summarized(session):
    r = session.get(f"{API}/videos/zzzzzzzzzzz", timeout=15)
    assert r.status_code == 404
    detail = r.json().get("detail", "")
    # Turkish detail
    assert any(w in detail.lower() for w in ["özet", "bulunam"])


# --- POST /api/videos ---
def test_videos_cached(session):
    r = session.post(f"{API}/videos", json={"url": f"https://www.youtube.com/watch?v={CACHED_VIDEO_ID}"}, timeout=30)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["video_id"] == CACHED_VIDEO_ID
    assert d["title"]
    assert d["thumbnail"].startswith("http")


def test_videos_invalid_url(session):
    r = session.post(f"{API}/videos", json={"url": "not a youtube link"}, timeout=15)
    assert r.status_code == 400
    assert "Geçersiz" in r.json()["detail"]


# --- Summarize (cached) ---
def test_summarize_cached_single_paragraph(session):
    r = session.post(f"{API}/videos/{CACHED_VIDEO_ID}/summarize", timeout=60)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d.get("cached") is True  # already summarized
    summary = d["summary"]
    assert isinstance(summary, str) and len(summary) > 50
    # single paragraph, no bullet lists
    assert "•" not in summary
    assert "\n- " not in summary
    assert "\n* " not in summary
    # roughly 150-200 words (allow some slack)
    words = len(summary.split())
    assert 100 <= words <= 300, f"unexpected word count: {words}"

    assert 1 <= len(d["chapters"]) <= 10
    for ch in d["chapters"]:
        assert isinstance(ch["start_seconds"], int)


def test_summarize_missing_video(session):
    r = session.post(f"{API}/videos/zzzzzzzzzzz/summarize", timeout=15)
    assert r.status_code == 404


# --- TTS (cached) ---
def test_tts_cached(session):
    r = session.post(f"{API}/videos/{CACHED_VIDEO_ID}/tts", timeout=60)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["audio_url"] == f"/api/audio/{CACHED_VIDEO_ID}.mp3"
    assert d.get("cached") is True


# --- Audio (GET / HEAD / Range) ---
def test_get_audio_full(session):
    r = session.get(f"{API}/audio/{CACHED_VIDEO_ID}.mp3", timeout=60)
    assert r.status_code == 200
    assert r.headers.get("content-type") == "audio/mpeg"
    assert r.headers.get("accept-ranges") == "bytes"
    assert int(r.headers.get("content-length", "0")) > 1000
    assert len(r.content) > 1000


def test_head_audio(session):
    r = session.head(f"{API}/audio/{CACHED_VIDEO_ID}.mp3", timeout=30)
    assert r.status_code == 200
    assert r.headers.get("content-type") == "audio/mpeg"
    assert r.headers.get("accept-ranges") == "bytes"
    assert int(r.headers.get("content-length", "0")) > 1000


def test_get_audio_range_206(session):
    r = session.get(
        f"{API}/audio/{CACHED_VIDEO_ID}.mp3",
        headers={"Range": "bytes=0-1023"},
        timeout=30,
    )
    assert r.status_code == 206
    assert r.headers.get("content-type") == "audio/mpeg"
    cr = r.headers.get("content-range", "")
    assert cr.startswith("bytes 0-1023/")
    assert int(r.headers.get("content-length", "0")) == 1024
    assert len(r.content) == 1024


def test_get_audio_not_found(session):
    r = session.get(f"{API}/audio/zzzzzzzzzzz.mp3", timeout=15)
    assert r.status_code == 404
