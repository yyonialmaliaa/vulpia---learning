import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

const ICON_TEXT: Record<Tone, string> = {
  violet: "text-primary-500",
  lime: "text-secondary-700",
  amber: "text-amber-600",
  peach: "text-tertiary-600",
  periwinkle: "text-periwinkle-500",
  red: "text-red-500",
  slate: "text-slate-400",
};

/** Kartu angka: label, angka besar, keterangan */
export function StatTile({
  label,
  value,
  suffix,
  icon: Icon,
  tone = "violet",
  hint,
  children,
  className,
}: {
  label: string;
  value: ReactNode;
  suffix?: string;
  icon?: LucideIcon;
  tone?: Tone;
  hint?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-5 shadow-card", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm leading-tight text-ink-soft">{label}</span>
        {Icon && <Icon className={cn("size-[18px] shrink-0", ICON_TEXT[tone])} aria-hidden />}
      </div>
      <div className="font-display text-[1.75rem] leading-none font-bold tracking-tight">
        {value}
        {suffix && <span className="ml-1 text-sm font-medium tracking-normal text-ink-muted">{suffix}</span>}
      </div>
      {hint && <div className="text-xs leading-relaxed text-ink-muted">{hint}</div>}
      {children}
    </div>
  );
}
