import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Meter } from "@/components/ui/meter";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

/** Baris kelas putih dengan garis warna mapel di kiri */
export function CourseListItem({
  href,
  code,
  eyebrow,
  title,
  progress,
  progressLabel,
}: {
  href: string;
  code: string;
  eyebrow: string;
  title: string;
  progress: number;
  progressLabel: string;
}) {
  const { icon: Icon, tone: toneKey } = subjectStyle(code);
  const tone = CARD_TONES[toneKey];

  return (
    <Link
      href={href}
      className="group relative flex items-center gap-4 overflow-hidden rounded-2xl bg-white p-4 pl-5 shadow-card transition hover:ring-1 hover:ring-primary-200"
    >
      <span className={cn("absolute inset-y-0 left-0 w-1.5", tone.accent)} aria-hidden />
      <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", tone.tile)}>
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block wrap-break-word font-display text-[11px] font-bold", tone.label)}>{eyebrow}</span>
        <span className="block wrap-break-word font-display font-bold">{title}</span>
        <span className="mt-2 flex items-center gap-3">
          <Meter value={progress} label={`${title}: ${progressLabel}`} tone={tone.meter} size="sm" className="max-w-40" />
          <span className="shrink-0 text-xs font-semibold text-ink-soft tabular-nums">{progressLabel}</span>
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
