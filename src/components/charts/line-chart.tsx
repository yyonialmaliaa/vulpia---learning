"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { useMeasure } from "@/components/charts/use-measure";

export type LinePoint = { label: string; value: number; detail?: string };

const PAD = { top: 14, right: 52, bottom: 30, left: 44 };

/** Rentang dan tick dengan langkah bulat (1, 2, 2,5, 5 kali pangkat sepuluh) */
function niceScale(min: number, max: number, count = 4) {
  const raw = Math.max(max - min, 1e-6) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Math.round(t * 1000) / 1000);
  return { lo, hi, ticks };
}

const numberFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** Satu seri tren waktu: garis 2px, area tipis, titik akhir berlabel, crosshair saat hover */
export function LineChart({
  points,
  height = 230,
  suffix = "",
  domain,
  ariaLabel,
}: {
  points: LinePoint[];
  height?: number;
  /** Satuan di belakang angka, misalnya "%" */
  suffix?: string;
  domain?: [number, number];
  ariaLabel: string;
}) {
  const format = (value: number) => `${numberFormat.format(value)}${suffix}`;
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const values = points.map((p) => p.value);
  const { lo, hi, ticks } = niceScale(domain?.[0] ?? Math.min(...values) - 0.5, domain?.[1] ?? Math.max(...values) + 0.5);
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length > 1 ? (i * innerW) / (points.length - 1) : innerW / 2);
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo || 1)) * innerH;

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${line} L${x(points.length - 1).toFixed(1)},${PAD.top + innerH} L${x(0).toFixed(1)},${PAD.top + innerH} Z`;
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(innerW / 64))));
  const last = points.length - 1;

  const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - bounds.left) / bounds.width;
    setActive(Math.max(0, Math.min(last, Math.round(ratio * last))));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    setActive((current) => {
      const base = current ?? last;
      return Math.max(0, Math.min(last, base + (event.key === "ArrowRight" ? 1 : -1)));
    });
  };

  const tooltipLeft = active === null ? 0 : Math.min(Math.max(x(active) - 80, 0), Math.max(0, width - 160));

  return (
    <div
      ref={ref}
      className="relative w-full outline-none"
      style={{ height }}
      tabIndex={0}
      role="img"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      onFocus={() => setActive(last)}
      onBlur={() => setActive(null)}
    >
      {width > 0 && points.length > 0 && (
        <svg width={width} height={height} className="block overflow-visible">
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--color-line)" strokeWidth={1} />
              <text x={PAD.left - 10} y={y(tick)} dy="0.32em" textAnchor="end" className="fill-ink-muted text-[11px] tabular-nums">
                {format(tick)}
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            (last - i) % labelEvery === 0 ? (
              <text key={p.label} x={x(i)} y={height - 8} textAnchor="middle" className="fill-ink-muted text-[11px]">
                {p.label}
              </text>
            ) : null,
          )}

          <path d={area} fill="var(--color-primary-500)" fillOpacity={0.1} />
          <path d={line} fill="none" stroke="var(--color-primary-500)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {active !== null && (
            <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--color-ink-muted)" strokeOpacity={0.35} strokeWidth={1} />
          )}
          <circle
            cx={x(active ?? last)}
            cy={y(points[active ?? last].value)}
            r={active === null ? 4 : 5}
            fill="var(--color-primary-500)"
            stroke="white"
            strokeWidth={2}
          />
          {active === null && (
            <text x={x(last) + 10} y={y(points[last].value)} dy="0.32em" className="fill-ink text-xs font-semibold">
              {format(points[last].value)}
            </text>
          )}

          <rect
            x={PAD.left}
            y={0}
            width={innerW}
            height={height}
            fill="transparent"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
      )}

      {active !== null && width > 0 && (
        <div
          className="pointer-events-none absolute top-0 w-40 rounded-2xl bg-white px-3 py-2 shadow-pop ring-1 ring-line"
          style={{ left: tooltipLeft }}
        >
          <p className="font-display text-base font-bold text-ink">{format(points[active].value)}</p>
          <p className="text-xs text-ink-muted">{points[active].detail ?? points[active].label}</p>
        </div>
      )}
    </div>
  );
}
