"use client";

import { useState } from "react";
import { useMeasure } from "@/components/charts/use-measure";

export type ColumnPoint = { label: string; value: number; detail?: string };

const PAD = { top: 22, right: 8, bottom: 26, left: 32 };

/** Kolom vertikal satu seri, maksimal 24px, ujung atas membulat 4px */
export function ColumnChart({
  points,
  height = 200,
  ariaLabel,
  unit = "",
}: {
  points: ColumnPoint[];
  height?: number;
  ariaLabel: string;
  unit?: string;
}) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const maxValue = Math.max(1, ...points.map((p) => p.value));
  // Langkah tick bilangan bulat yang bulat (1, 2, 5, 10, 20, ...)
  const rawStep = maxValue / 3;
  const power = 10 ** Math.floor(Math.log10(Math.max(1, rawStep)));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rawStep) ?? 10 * power);
  const top = Math.ceil(maxValue / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const slot = points.length ? innerW / points.length : 0;
  const barWidth = Math.min(24, slot * 0.6);
  const y = (v: number) => PAD.top + innerH - (v / top) * innerH;
  const peak = points.reduce((best, p, i) => (p.value > points[best].value ? i : best), 0);
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(innerW / 44))));

  return (
    <div ref={ref} className="relative w-full" style={{ height }} role="img" aria-label={ariaLabel}>
      {width > 0 && (
        <svg width={width} height={height} className="block">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="fill-ink-muted text-[11px] tabular-nums">
                {tick}
              </text>
            </g>
          ))}
          {points.map((p, i) => {
            const cx = PAD.left + slot * i + slot / 2;
            const h = Math.max(0, (p.value / top) * innerH);
            const r = Math.min(4, barWidth / 2, h);
            const x0 = cx - barWidth / 2;
            const y0 = PAD.top + innerH - h;
            const path =
              h > 0
                ? `M${x0},${PAD.top + innerH} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + barWidth - r} Q${x0 + barWidth},${y0} ${x0 + barWidth},${y0 + r} V${PAD.top + innerH} Z`
                : "";
            return (
              <g key={p.label} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
                <rect x={PAD.left + slot * i} y={PAD.top} width={slot} height={innerH} fill="transparent" />
                {path && <path d={path} fill={active === i ? "var(--color-primary-600)" : "var(--color-primary-500)"} />}
                {i === peak && active === null && p.value > 0 && (
                  <text x={cx} y={y0 - 6} textAnchor="middle" className="fill-ink text-[11px] font-semibold tabular-nums">
                    {p.value}
                  </text>
                )}
                {(points.length - 1 - i) % labelEvery === 0 && (
                  <text x={cx} y={height - 8} textAnchor="middle" className="fill-ink-muted text-[11px]">
                    {p.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {active !== null && width > 0 && (
        <div
          className="pointer-events-none absolute top-0 rounded-2xl bg-white px-3 py-2 shadow-pop ring-1 ring-line"
          style={{ left: Math.min(Math.max(PAD.left + slot * active + slot / 2 - 70, 0), Math.max(0, width - 140)), width: 140 }}
        >
          <p className="font-display text-base font-bold">
            {points[active].value}
            {unit && <span className="text-xs font-medium text-ink-muted"> {unit}</span>}
          </p>
          <p className="text-xs text-ink-muted">{points[active].detail ?? points[active].label}</p>
        </div>
      )}
    </div>
  );
}
