import { History as HistoryIcon, Play } from "lucide-react";

export const History = ({ items, onSelect }) => {
  if (!items || items.length === 0) return null;

  return (
    <div data-testid="history-section" className="space-y-3">
      <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-400 px-1">
        <HistoryIcon size={14} /> Geçmiş — dokun, yeniden dinle
      </h2>
      <div className="space-y-2.5">
        {items.map((v) => (
          <button
            key={v.video_id}
            data-testid={`history-item-${v.video_id}`}
            onClick={() => onSelect(v.video_id)}
            className="w-full flex items-center gap-3 bg-[#13151d] border border-[#2d3243] rounded-2xl p-2.5 text-left active:scale-[0.98] active:border-amber-500/50 transition-all"
          >
            <div className="relative shrink-0">
              <img
                src={v.thumbnail}
                alt=""
                className="h-14 w-24 rounded-xl object-cover bg-[#0b0c10]"
                loading="lazy"
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="h-8 w-8 rounded-full bg-black/55 flex items-center justify-center text-amber-400">
                  <Play size={16} fill="currentColor" className="ml-0.5" />
                </span>
              </span>
            </div>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold text-gray-100 leading-snug line-clamp-2">
                {v.title}
              </span>
              {v.channel && (
                <span className="block text-xs text-gray-500 mt-0.5 truncate">{v.channel}</span>
              )}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
