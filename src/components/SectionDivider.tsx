"use client";

import React from "react";
import { Sparkles } from "lucide-react";

interface SectionDividerProps {
  label?: string;
  badge?: string;
  fromTone?: "white" | "slate" | "navy";
  toTone?: "white" | "slate" | "navy";
  className?: string;
}

export default function SectionDivider({
  label,
  badge,
  fromTone = "white",
  toTone = "slate",
  className = "",
}: SectionDividerProps) {
  // Gradient transition matching the page's light/dark alternating background rhythm:
  // navy: bg-navy-950 / #040A14
  // white: bg-white dark:bg-[#071324]
  // slate: bg-slate-50 dark:bg-[#06101E]
  const fromClass =
    fromTone === "navy"
      ? "from-[#040A14] dark:from-[#040A14]"
      : fromTone === "white"
      ? "from-white dark:from-[#071324]"
      : "from-slate-50 dark:from-[#06101E]";

  const toClass =
    toTone === "navy"
      ? "to-[#040A14] dark:to-[#040A14]"
      : toTone === "white"
      ? "to-white dark:to-[#071324]"
      : "to-slate-50 dark:to-[#06101E]";

  return (
    <div
      aria-hidden="true"
      className={`relative w-full py-6 sm:py-8 bg-gradient-to-b ${fromClass} via-transparent ${toClass} transition-colors duration-100 flex items-center justify-center overflow-hidden ${className}`}
    >
      {/* Soft Ambient Radial Lighting */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[60px] bg-gold-500/[0.08] dark:bg-gold-500/[0.12] blur-3xl pointer-events-none rounded-full" />

      {/* Full-width Hairline Architectural Horizon Line */}
      <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        {/* Left Tapered Line */}
        <div className="flex-1 h-px bg-gradient-to-r from-transparent via-slate-300/60 dark:via-white/10 to-gold-500/40" />

        {/* Center Node / Badge */}
        <div className="mx-4 sm:mx-6 shrink-0 flex items-center gap-2">
          {label ? (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 dark:bg-[#0B1F3A]/90 backdrop-blur-md border border-gold-500/30 dark:border-gold-500/40 shadow-sm shadow-gold-500/5">
              <div className="w-1.5 h-1.5 rotate-45 bg-gold-500 shadow-[0_0_6px_rgba(212,167,44,0.6)]" />
              <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.22em] text-slate-700 dark:text-gold-300">
                {label}
              </span>
              {badge && (
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-gold-500/10 text-gold-600 dark:text-gold-400 font-semibold">
                  {badge}
                </span>
              )}
            </div>
          ) : (
            <div className="relative flex items-center justify-center">
              <div className="w-2.5 h-2.5 rotate-45 border border-gold-500/60 bg-white dark:bg-[#071324] shadow-[0_0_10px_rgba(212,167,44,0.4)]" />
              <div className="absolute w-1 h-1 bg-gold-500 rotate-45" />
            </div>
          )}
        </div>

        {/* Right Tapered Line */}
        <div className="flex-1 h-px bg-gradient-to-r from-gold-500/40 via-slate-300/60 dark:via-white/10 to-transparent" />
      </div>
    </div>
  );
}
