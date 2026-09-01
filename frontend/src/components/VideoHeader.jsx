import { ExternalLink } from "lucide-react";

export const VideoHeader = ({ video }) => (
  <div className="fade-up bg-[#13151d] border border-[#2d3243] rounded-3xl overflow-hidden">
    <img
      data-testid="video-thumbnail-image"
      src={video.thumbnail}
      alt={video.title}
      className="w-full aspect-video object-cover"
    />
    <div className="p-4 flex items-start gap-3">
      <div className="flex-1 min-w-0">
        <h1 data-testid="video-title-heading" className="text-base font-bold text-gray-100 leading-snug font-heading">
          {video.title}
        </h1>
        {video.channel && <p className="text-sm text-gray-500 mt-1">{video.channel}</p>}
      </div>
      <a
        data-testid="open-youtube-link"
        href={`https://www.youtube.com/watch?v=${video.video_id}`}
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0 h-11 w-11 rounded-xl border border-[#2d3243] flex items-center justify-center text-gray-400 active:bg-[#1c1f2b]"
        aria-label="YouTube'da aç"
      >
        <ExternalLink size={18} />
      </a>
    </div>
  </div>
);
