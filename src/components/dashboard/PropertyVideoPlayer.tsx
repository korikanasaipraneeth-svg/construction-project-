"use client";

import React, { useState } from "react";
import { AlertCircle, ExternalLink, Video } from "lucide-react";

function isDirectPlayableVideoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith("/api/property-media/")) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const lowerPath = parsed.pathname.toLowerCase();
    return lowerPath.endsWith(".mp4") || lowerPath.endsWith(".webm");
  } catch {
    return false;
  }
}

export default function PropertyVideoPlayer({
  url,
  caption,
  title = "Property Walkthrough Video",
}: {
  url: string;
  caption?: string | null;
  title?: string;
}) {
  const [hasError, setHasError] = useState(false);
  const directPlayable = isDirectPlayableVideoUrl(url);

  if (!directPlayable || hasError) {
    return (
      <div className="p-4 rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8FAFC] dark:bg-[#06101E] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs">
          {hasError ? (
            <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
          ) : (
            <Video className="w-4 h-4 text-[#D4A72C] shrink-0" />
          )}
          <div>
            <p className="font-semibold text-[#111827] dark:text-white">
              {caption || title}
            </p>
            {hasError && (
              <p className="text-[11px] text-[#64748B]">
                Inline playback unavailable in this browser. Open externally to view.
              </p>
            )}
          </div>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1F3A] text-white dark:bg-[#D4A72C] dark:text-[#0B1F3A] text-xs font-semibold"
        >
          <span>Open Video</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-white/10 bg-black">
        <video
          controls
          playsInline
          preload="metadata"
          src={url}
          onError={() => setHasError(true)}
          className="w-full max-h-[420px] block"
        >
          Your browser does not support HTML5 video playback.
        </video>
      </div>
      {caption && (
        <p className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-1.5">
          <Video className="w-3.5 h-3.5 text-[#D4A72C] shrink-0" />
          <span>{caption}</span>
        </p>
      )}
    </div>
  );
}
