import { Check, Loader2 } from "lucide-react";

const STEPS = [
  { key: "transcript", label: "Transkript çekiliyor" },
  { key: "summary", label: "Özet oluşturuluyor" },
  { key: "audio", label: "Ses üretiliyor" },
];

export const LoadingSteps = ({ currentStep }) => {
  const currentIdx = STEPS.findIndex((s) => s.key === currentStep);
  return (
    <div
      data-testid="loading-status-container"
      className="fade-up bg-[#13151d] border border-[#2d3243] rounded-3xl p-6 space-y-5"
    >
      {STEPS.map((step, i) => {
        const done = i < currentIdx;
        const active = i === currentIdx;
        return (
          <div key={step.key} data-testid={`loading-step-${step.key}`} className="flex items-center gap-4">
            <div
              className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                done
                  ? "bg-emerald-500/20 text-emerald-400"
                  : active
                  ? "bg-amber-500/20 text-amber-400 step-dot-active"
                  : "bg-[#1c1f2b] text-gray-600"
              }`}
            >
              {done ? <Check size={20} /> : active ? <Loader2 size={20} className="animate-spin" /> : <span className="text-sm font-bold">{i + 1}</span>}
            </div>
            <span
              className={`text-base font-semibold ${
                done ? "text-emerald-400" : active ? "text-amber-300" : "text-gray-600"
              }`}
            >
              {step.label}
              {active && <span className="animate-pulse">…</span>}
              {active && step.key === "transcript" && (
                <span className="block text-xs font-normal text-gray-500 mt-0.5">
                  Altyazı yoksa ses indirilip Whisper ile çözümlenir — birkaç dakika sürebilir
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
};
