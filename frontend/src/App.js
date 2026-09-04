import { useEffect, useState } from "react";
import "@/App.css";
import axios from "axios";
import { toast, Toaster } from "sonner";
import { AudioLines, ClipboardPaste, Crosshair, RotateCcw, X } from "lucide-react";
import { LoadingSteps } from "@/components/LoadingSteps";
import { AudioPlayer } from "@/components/AudioPlayer";
import { ChapterList } from "@/components/ChapterList";
import { SummaryCard } from "@/components/SummaryCard";
import { VideoHeader } from "@/components/VideoHeader";
import { DrivingMode } from "@/components/DrivingMode";
import { History } from "@/components/History";
import { Splash } from "@/components/Splash";
import { useAudioController } from "@/hooks/useAudioController";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Paylaşım hedefi / derin link: sayfa yüklenirken (modül seviyesinde, tek sefer)
// paylaşılan linki yakala ki StrictMode çift-mount query'yi temizlese bile kaybolmasın.
const _sp = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams("");
const _sharedRaw = _sp.get("url") || _sp.get("text") || _sp.get("title") || "";
const _sharedMatch = _sharedRaw.match(/https?:\/\/[^\s]+/);
const INITIAL_SHARED_LINK = _sharedMatch
  ? _sharedMatch[0]
  : _sharedRaw.trim().startsWith("http")
    ? _sharedRaw.trim()
    : "";
if (INITIAL_SHARED_LINK && typeof window !== "undefined") {
  window.history.replaceState({}, "", window.location.pathname);
}

export default function App() {
  const [url, setUrl] = useState("");
  const [phase, setPhase] = useState("idle"); // idle | loading | result
  const [step, setStep] = useState("transcript");
  const [video, setVideo] = useState(null);
  const [result, setResult] = useState(null);
  const [drivingMode, setDrivingMode] = useState(false);
  const [history, setHistory] = useState([]);
  const [showSplash, setShowSplash] = useState(true);
  const audio = useAudioController();

  const loadHistory = async () => {
    try {
      const { data } = await axios.get(`${API}/history`);
      setHistory(data);
    } catch {
      /* geçmiş yüklenemezse sessiz geç */
    }
  };

  useEffect(() => {
    loadHistory();
    const t = setTimeout(() => setShowSplash(false), 1500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (INITIAL_SHARED_LINK) {
      setUrl(INITIAL_SHARED_LINK);
      summarize(INITIAL_SHARED_LINK);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openFromHistory = async (videoId) => {
    setPhase("loading");
    setStep("audio");
    try {
      const { data } = await axios.get(`${API}/videos/${videoId}`);
      setVideo({
        video_id: data.video_id,
        title: data.title,
        channel: data.channel,
        thumbnail: data.thumbnail,
      });
      let audioUrl = null;
      if (data.has_audio) {
        audioUrl = `${BACKEND_URL}/api/audio/${videoId}.mp3`;
      } else {
        const { data: a } = await axios.post(`${API}/videos/${videoId}/tts`);
        audioUrl = `${BACKEND_URL}${a.audio_url}`;
      }
      setResult({ summary: data.summary, chapters: data.chapters, audioUrl });
      setPhase("result");
    } catch (e) {
      const msg = e.response?.data?.detail || "Kayıtlı özet açılamadı.";
      toast.error(msg);
      setPhase("idle");
    }
  };

  const summarize = async (inputUrl) => {
    const link = (inputUrl || url).trim();
    if (!link) {
      toast.error("Önce bir YouTube linki yapıştırın");
      return;
    }
    setPhase("loading");
    setStep("transcript");
    try {
      const { data: v } = await axios.post(`${API}/videos`, { url: link });
      setVideo(v);
      setStep("summary");
      const { data: s } = await axios.post(`${API}/videos/${v.video_id}/summarize`);
      setStep("audio");
      const { data: a } = await axios.post(`${API}/videos/${v.video_id}/tts`);
      setResult({ ...s, audioUrl: `${BACKEND_URL}${a.audio_url}` });
      setPhase("result");
      loadHistory();
    } catch (e) {
      const msg = e.response?.data?.detail || "Bir şeyler ters gitti, lütfen tekrar deneyin.";
      toast.error(msg);
      setPhase("idle");
    }
  };

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setUrl(text);
    } catch {
      toast.error("Panoya erişilemedi — linki elle yapıştırın");
    }
  };

  const reset = () => {
    setPhase("idle");
    setUrl("");
    setVideo(null);
    setResult(null);
    setDrivingMode(false);
    loadHistory();
  };

  return (
    <div className="min-h-screen bg-[#0b0c10]">
      <Splash show={showSplash} />
      <Toaster theme="dark" position="top-center" richColors />
      <audio ref={audio.audioRef} src={result?.audioUrl} preload="auto" />
      <DrivingMode
        open={drivingMode}
        onClose={() => setDrivingMode(false)}
        audio={audio}
        title={video?.title}
        hasAudio={phase === "result" && !!result}
      />
      <div
        className="max-w-md mx-auto min-h-screen px-4 flex flex-col gap-6"
        style={{
          paddingTop: "max(1.5rem, env(safe-area-inset-top))",
          paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
        }}
      >
        <header className="flex items-center justify-between">
          <div data-testid="header-logo" className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl overflow-hidden bg-[#13151d] ring-1 ring-amber-500/30">
              <img src="/logo192.png" alt="shortList" className="h-full w-full object-cover" />
            </div>
            <span className="text-2xl font-extrabold tracking-tight font-heading">shortList</span>
          </div>
          <button
            data-testid="driving-mode-open-button"
            onClick={() => setDrivingMode(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold uppercase tracking-widest active:scale-95 transition-transform"
          >
            <Crosshair size={12} /> Sürüş Modu
          </button>
        </header>

        {phase === "idle" && (
          <div className="flex-1 flex flex-col justify-center gap-8 fade-up">
            <div className="space-y-3">
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight font-heading">
                Videonun sonucunu <span className="text-amber-400">10 saniyede</span> duy.
              </h1>
              <p className="text-base text-gray-400 leading-relaxed">
                YouTube linkini yapıştır — transkripti biz çekelim, sonucu en başta veren tek bir sesli özet dinle.
              </p>
            </div>

            <div className="space-y-4">
              <div className="relative">
                <input
                  data-testid="youtube-url-input"
                  type="url"
                  inputMode="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && summarize()}
                  placeholder="https://youtube.com/watch?v=..."
                  className="w-full h-16 rounded-2xl bg-[#13151d] border border-[#2d3243] focus:border-amber-500 focus:outline-none px-5 pr-14 text-base text-gray-100 placeholder:text-gray-600 transition-colors"
                />
                {url ? (
                  <button
                    onClick={() => setUrl("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-xl flex items-center justify-center text-gray-500 active:bg-[#1c1f2b]"
                    aria-label="Temizle"
                  >
                    <X size={20} />
                  </button>
                ) : (
                  <button
                    data-testid="paste-button"
                    onClick={pasteFromClipboard}
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-xl flex items-center justify-center text-amber-400 active:bg-[#1c1f2b]"
                    aria-label="Yapıştır"
                  >
                    <ClipboardPaste size={20} />
                  </button>
                )}
              </div>

              <button
                data-testid="submit-summarize-button"
                onClick={() => summarize()}
                className="w-full h-16 rounded-2xl bg-amber-500 hover:bg-amber-400 text-black text-lg font-extrabold flex items-center justify-center gap-3 active:scale-[0.98] transition-all glow-ring font-heading"
              >
                <AudioLines size={24} /> Özetle
              </button>
            </div>

            <p className="text-xs text-gray-600 text-center leading-relaxed">
              Altyazısı olan her YouTube videosuyla çalışır · Özet her zaman Türkçe
            </p>

            <History items={history} onSelect={openFromHistory} />
          </div>
        )}

        {phase === "loading" && (
          <div className="flex-1 flex flex-col justify-center gap-6">
            {video && <VideoHeader video={video} />}
            <LoadingSteps currentStep={step} />
          </div>
        )}

        {phase === "result" && video && result && (
          <div className="flex flex-col gap-5 pb-10">
            <VideoHeader video={video} />
            <AudioPlayer audio={audio} />
            <button
              data-testid="enter-driving-mode-button"
              onClick={() => setDrivingMode(true)}
              className="w-full h-16 rounded-2xl bg-amber-500/10 border border-amber-500/40 text-amber-300 text-base font-extrabold flex items-center justify-center gap-3 active:scale-[0.98] transition-all font-heading"
            >
              <Crosshair size={22} /> Sürüş Modu'na geç
            </button>
            <SummaryCard summary={result.summary} />
            <ChapterList chapters={result.chapters} videoId={video.video_id} />
            <button
              data-testid="new-summary-button"
              onClick={reset}
              className="w-full h-14 rounded-2xl border border-[#2d3243] text-gray-300 font-bold flex items-center justify-center gap-2 active:bg-[#1c1f2b] transition-colors"
            >
              <RotateCcw size={18} /> Yeni video özetle
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
