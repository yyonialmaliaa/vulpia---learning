import { METER_TONES, type Tone } from "@/lib/tones";
import { clamp, cn } from "@/lib/utils";

const HEIGHTS = { sm: "h-1.5", md: "h-2", lg: "h-3" };

export function Meter({
  value,
  max = 100,
  tone = "violet",
  size = "md",
  label,
  className,
  trackClassName,
  fillClassName,
}: {
  value: number;
  max?: number;
  tone?: Tone | "white" | "ink";
  size?: keyof typeof HEIGHTS;
  label: string;
  className?: string;
  trackClassName?: string;
  fillClassName?: string;
}) {
  const pct = clamp(max > 0 ? (value / max) * 100 : 0, 0, 100);
  const [track, fill] = METER_TONES[tone];
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      className={cn("w-full overflow-hidden rounded-full", HEIGHTS[size], trackClassName ?? track, className)}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-700 ease-out", fillClassName ?? fill)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
