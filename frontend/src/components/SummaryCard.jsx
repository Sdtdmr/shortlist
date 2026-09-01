import { useState } from "react";
import { Copy, Check, Type } from "lucide-react";

export const SummaryCard = ({ summary }) => {
  const [copied, setCopied] = useState(false);
  const [large, setLarge] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <div data-testid="summary-text-card" className="fade-up bg-[#13151d] border border-[#2d3243] rounded-3xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xs font-bold uppercase tracking-widest text-amber-400">Sesli Özet Metni</h2>
        <div className="flex gap-2">
          <button
            data-testid="font-size-toggle"
            onClick={() => setLarge(!large)}
            className="h-11 w-11 rounded-xl border border-[#2d3243] flex items-center justify-center text-gray-400 active:bg-[#1c1f2b]"
            aria-label="Yazı boyutu"
          >
            <Type size={large ? 22 : 16} />
          </button>
          <button
            data-testid="copy-summary-button"
            onClick={copy}
            className="h-11 w-11 rounded-xl border border-[#2d3243] flex items-center justify-center text-gray-400 active:bg-[#1c1f2b]"
            aria-label="Kopyala"
          >
            {copied ? <Check size={18} className="text-emerald-400" /> : <Copy size={18} />}
          </button>
        </div>
      </div>
      <p className={`${large ? "text-xl" : "text-base"} leading-relaxed text-gray-200`}>{summary}</p>
    </div>
  );
};
