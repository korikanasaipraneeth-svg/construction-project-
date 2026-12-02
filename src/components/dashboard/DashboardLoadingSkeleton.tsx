import React from "react";

export function DashboardLoadingSkeleton({
  title,
  subtitle,
  cards = 4,
  variant = "standard",
}: {
  title?: string;
  subtitle?: string;
  cards?: number;
  variant?: "standard" | "hero";
}) {
  return (
    <div className="space-y-6">
      {variant === "hero" ? (
        <div className="bg-[#0B1F3A] text-white rounded-2xl p-6 sm:p-8 border border-white/10 shadow-elevation-2">
          {title ? (
            <>
              <h1
                className="text-2xl sm:text-3xl font-bold tracking-tight"
                style={{ fontFamily: "Manrope, sans-serif" }}
              >
                {title}
              </h1>
              {subtitle && <p className="mt-1 text-sm text-slate-300">{subtitle}</p>}
            </>
          ) : (
            <div className="space-y-3 animate-pulse">
              <div className="h-3 w-36 rounded bg-white/15" />
              <div className="h-8 w-72 max-w-full rounded bg-white/20" />
              <div className="h-4 w-96 max-w-full rounded bg-white/10" />
            </div>
          )}
        </div>
      ) : title ? (
        <div>
          <h1
            className="text-2xl font-bold text-[#111827] dark:text-white"
            style={{ fontFamily: "Manrope, sans-serif" }}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-[#64748B] dark:text-slate-400">{subtitle}</p>
          )}
        </div>
      ) : (
        <div className="space-y-2 animate-pulse">
          <div className="h-7 w-60 max-w-full rounded-lg bg-slate-200 dark:bg-white/10" />
          <div className="h-4 w-96 max-w-full rounded bg-slate-100 dark:bg-white/5" />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white dark:bg-[#0B1F3A]/60 border border-[#E2E8F0] dark:border-white/10 rounded-2xl p-5 animate-pulse"
          >
            <div className="h-3 w-24 bg-slate-200 dark:bg-white/10 rounded mb-3" />
            <div className="h-7 w-16 bg-slate-200 dark:bg-white/10 rounded mb-2" />
            <div className="h-3 w-32 bg-slate-100 dark:bg-white/5 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
