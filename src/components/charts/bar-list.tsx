"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type BarItem = { label: string; value: number; display: string; detail?: string };

/**
 * Bar horizontal satu seri. Nilai tampil di ujung bar, detail tambahan muncul saat hover atau fokus.
 * Kolom bar menyisakan ruang di kanan (pr-12) untuk label, jadi panjang bar selalu proporsional.
 */
export function BarList({
  bars,
  max = 100,
  reference,
  ariaLabel,
}: {
  bars: BarItem[];
  max?: number;
  reference?: { value: number; label: string };
  ariaLabel: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const pct = (value: number) => Math.max(0.5, Math.min(100, (value / max) * 100));

  return (
    <div role="list" aria-label={ariaLabel} className="relative grid grid-cols-[minmax(0,6.5rem)_1fr] gap-x-3 gap-y-2.5 pt-5">
      {reference && (
        <div aria-hidden className="pointer-events-none relative z-10 col-start-2 mr-12" style={{ gridRow: `1 / span ${bars.length}` }}>
          <div className="absolute -top-5 bottom-0 w-px bg-ink/30" style={{ left: `${pct(reference.value)}%` }}>
            <span className="absolute -top-0.5 left-1.5 text-[11px] font-semibold whitespace-nowrap text-ink-muted">
              {reference.label}
            </span>
          </div>
        </div>
      )}

      {bars.map((bar, i) => (
        <div
          key={bar.label}
          role="listitem"
          tabIndex={0}
          onPointerEnter={() => setActive(i)}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive(i)}
          onBlur={() => setActive(null)}
          className="col-span-2 col-start-1 grid grid-cols-subgrid items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-300"
          style={{ gridRow: i + 1 }}
          aria-label={`${bar.label}: ${bar.display}${bar.detail ? `, ${bar.detail}` : ""}`}
        >
          <span className="wrap-break-word text-sm font-medium text-ink-soft">{bar.label}</span>
          <div className="relative h-7 pr-12">
            <div className="relative h-full">
              <div
                className={cn(
                  "absolute top-1/2 left-0 h-3.5 -translate-y-1/2 rounded-r-[4px] transition-colors",
                  active === i ? "bg-primary-600" : "bg-primary-500",
                )}
                style={{ width: `${pct(bar.value)}%` }}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2 pl-2 text-sm font-semibold whitespace-nowrap text-ink tabular-nums"
                style={{ left: `${pct(bar.value)}%` }}
              >
                {bar.display}
              </span>
              {active === i && bar.detail && (
                <span className="absolute right-0 bottom-full z-20 mb-1 rounded-xl bg-ink px-2.5 py-1 text-xs whitespace-nowrap text-white shadow-pop">
                  {bar.detail}
                </span>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
