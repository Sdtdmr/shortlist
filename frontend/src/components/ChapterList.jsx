import { ExternalLink } from "lucide-react";

const fmt = (s) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};

export const ChapterList = ({ chapters, videoId }) => (
  <div data-testid="chapter-list-container" className="fade-up space-y-3">
    <h2 className="text-xs font-bold uppercase tracking-widest text-amber-400 px-1">Bölümler — dokun, YouTube'da o andan aç</h2>
    {chapters.map((ch, i) => (
      <a
        key={i}
        data-testid={`chapter-item-${i}`}
        href={`https://www.youtube.com/watch?v=${videoId}&t=${ch.start_seconds}s`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-start gap-4 bg-[#13151d] border border-[#2d3243] rounded-2xl p-4 active:scale-[0.98] active:border-amber-500/50 transition-all"
      >
        <span
          data-testid={`chapter-item-timestamp-${i}`}
          className="shrink-0 mt-0.5 px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 font-mono text-sm font-bold"
        >
          {fmt(ch.start_seconds)}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-base font-semibold text-gray-100 leading-snug">{ch.title}</span>
          <span className="block text-sm text-gray-400 mt-1 leading-relaxed">{ch.description}</span>
        </span>
        <ExternalLink size={16} className="shrink-0 text-gray-600 mt-1" />
      </a>
    ))}
  </div>
);
