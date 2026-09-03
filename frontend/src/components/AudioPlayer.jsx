import { Pause, Play } from "lucide-react";

const SPEEDS = [
  { v: 0.85, label: "0.85x", tid: "speed-button-085" },
  { v: 1, label: "1x", tid: "speed-button-1" },
  { v: 1.25, label: "1.25x", tid: "speed-button-125" },
  { v: 1.5, label: "1.5x", tid: "speed-button-15" },
];

const BAR_HEIGHTS = [14, 26, 40, 22, 34, 48, 30, 18, 42, 24, 36, 50, 28, 16, 38, 44, 20, 32, 46, 26];

const fmt = (s) => {
  if (!isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

export const AudioPlayer = ({ audio }) => {
  const { playing, speed, current, duration, toggle, seek, changeSpeed } = audio;

  return (
    <div className="fade-up bg-[#13151d] border border-[#2d3243] rounded-3xl p-6 flex flex-col items-center gap-5">
      <div data-testid="audio-waveform-visualizer" className="flex items-end justify-center gap-1.5 h-14 w-full">
        {BAR_HEIGHTS.map((h, i) => (
          <div
            key={i}
            className={`wave-bar ${playing ? "" : "paused"}`}
            style={{ height: `${h}px`, animationDelay: `${i * 0.07}s` }}
          />
        ))}
      </div>

      <button
        data-testid="audio-play-pause-button"
        onClick={toggle}
        className="h-24 w-24 rounded-full bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center glow-ring active:scale-95 transition-transform"
        aria-label={playing ? "Duraklat" : "Oynat"}
      >
        {playing ? <Pause size={40} fill="currentColor" /> : <Play size={40} fill="currentColor" className="ml-1.5" />}
      </button>

      <div className="w-full space-y-2">
        <input
          data-testid="audio-progress-slider"
          type="range"
          className="progress-slider"
          min={0}
          max={duration || 0}
          step={0.1}
          value={current}
          onChange={(e) => seek(Number(e.target.value))}
        />
        <div className="flex justify-between text-sm text-gray-400 font-mono">
          <span data-testid="audio-time-current">{fmt(current)}</span>
          <span data-testid="audio-time-total">{fmt(duration)}</span>
        </div>
      </div>

      <div className="flex gap-2 w-full">
        {SPEEDS.map((s) => (
          <button
            key={s.v}
            data-testid={s.tid}
            onClick={() => changeSpeed(s.v)}
            className={`flex-1 h-12 rounded-xl text-sm font-bold border transition-colors ${
              speed === s.v
                ? "bg-amber-500/15 border-amber-500 text-amber-300"
                : "border-[#2d3243] text-gray-400 active:bg-[#1c1f2b]"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
};
