import { AnimatePresence, motion } from "framer-motion";
import { Crosshair, Pause, Play, RotateCcw, RotateCw, X, Clock } from "lucide-react";

const fmt = (s) => {
  if (!isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

const SPEEDS = [0.85, 1, 1.25, 1.5];

export const DrivingMode = ({ open, onClose, audio, title, hasAudio }) => {
  const { playing, current, duration, speed, toggle, skip, changeSpeed } = audio;
  const pct = duration ? (current / duration) * 100 : 0;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-testid="driving-mode-overlay"
          initial={{ opacity: 0, y: "100%" }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: "100%" }}
          transition={{ type: "spring", damping: 26, stiffness: 210 }}
          className="fixed inset-0 z-50 bg-[#08090c] text-white flex flex-col p-6 sm:p-10 overflow-hidden"
          style={{
            paddingTop: "max(1.5rem, env(safe-area-inset-top))",
            paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
          }}
        >
          <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-amber-400">
              <Crosshair size={22} strokeWidth={2.5} />
              <span className="font-extrabold tracking-[0.25em] uppercase text-sm font-heading">
                Sürüş Modu
              </span>
            </div>
            <button
              data-testid="driving-mode-close-button"
              onClick={onClose}
              className="h-16 w-16 rounded-full bg-white/10 flex items-center justify-center active:scale-95 hover:bg-white/20 transition-all"
              aria-label="Sürüş modunu kapat"
            >
              <X size={30} />
            </button>
          </div>

          <div className="relative flex-1 flex flex-col items-center justify-center text-center w-full max-w-2xl mx-auto">
            {hasAudio ? (
              <>
                <div className="mb-12 sm:mb-16">
                  <div className="text-amber-400 font-mono text-xs tracking-[0.35em] uppercase mb-5">
                    Şu An Çalıyor
                  </div>
                  <h2
                    data-testid="driving-mode-title"
                    className="text-2xl sm:text-4xl font-bold text-white leading-snug line-clamp-3 px-2"
                  >
                    {title || "Video Özeti"}
                  </h2>
                </div>

                <div className="flex items-center justify-center gap-8 sm:gap-14 w-full mb-14">
                  <button
                    data-testid="driving-mode-back-15"
                    onClick={() => skip(-15)}
                    className="h-24 w-24 sm:h-28 sm:w-28 rounded-full bg-white/5 flex flex-col items-center justify-center gap-1 active:scale-95 hover:bg-white/10 transition-all"
                    aria-label="15 saniye geri"
                  >
                    <RotateCcw size={38} strokeWidth={2.2} />
                    <span className="text-[11px] text-white/50 font-bold">15s</span>
                  </button>

                  <button
                    data-testid="driving-mode-play-pause"
                    onClick={toggle}
                    className={`h-44 w-44 sm:h-56 sm:w-56 rounded-full flex items-center justify-center active:scale-95 transition-all shadow-[0_0_60px_rgba(245,158,11,0.35)] ${
                      playing ? "bg-amber-500 text-black" : "bg-white text-black"
                    }`}
                    aria-label={playing ? "Duraklat" : "Oynat"}
                  >
                    {playing ? (
                      <Pause size={84} fill="currentColor" />
                    ) : (
                      <Play size={84} fill="currentColor" className="ml-3" />
                    )}
                  </button>

                  <button
                    data-testid="driving-mode-fwd-15"
                    onClick={() => skip(15)}
                    className="h-24 w-24 sm:h-28 sm:w-28 rounded-full bg-white/5 flex flex-col items-center justify-center gap-1 active:scale-95 hover:bg-white/10 transition-all"
                    aria-label="15 saniye ileri"
                  >
                    <RotateCw size={38} strokeWidth={2.2} />
                    <span className="text-[11px] text-white/50 font-bold">15s</span>
                  </button>
                </div>

                <div className="w-full max-w-lg space-y-3">
                  <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      data-testid="driving-mode-progress-fill"
                      className="h-full bg-amber-500 transition-[width] duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-base font-mono text-white/60">
                    <span data-testid="driving-mode-current">{fmt(current)}</span>
                    <span data-testid="driving-mode-total">{fmt(duration)}</span>
                  </div>

                  <div className="flex gap-2.5 pt-4">
                    {SPEEDS.map((v) => (
                      <button
                        key={v}
                        data-testid={`driving-mode-speed-${String(v).replace(".", "")}`}
                        onClick={() => changeSpeed(v)}
                        className={`flex-1 h-14 rounded-2xl text-base font-bold border transition-colors ${
                          speed === v
                            ? "bg-amber-500/20 border-amber-500 text-amber-300"
                            : "border-white/10 text-white/50 active:bg-white/5"
                        }`}
                      >
                        {v}x
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center">
                <Clock size={64} strokeWidth={1.5} className="text-white/20 mb-6" />
                <div className="text-2xl sm:text-3xl text-white/60 font-semibold">Bekleniyor…</div>
                <p className="text-white/35 mt-5 text-base max-w-sm leading-relaxed">
                  Sürüş modunu kullanmak için önce bir videonun özetini çıkarın.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
