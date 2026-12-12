import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

/** Kartu kelas putih, warna mapel hanya di kotak ikon */
export function CourseTile({
  href,
  code,
  chip,
  title,
  subtitle,
  meta,
  footer,
  actionLabel = "Buka kelas",
}: {
  href: string;
  code: string;
  chip: string;
  title: string;
  subtitle?: string;
  meta: string[];
  footer?: string;
  actionLabel?: string;
}) {
  const { icon: Icon, tone } = subjectStyle(code);

  return (
    <Link href={href} className="group flex flex-col rounded-2xl bg-white p-5 shadow-card transition duration-200 hover:ring-1 hover:ring-primary-200">
      <div className="flex items-center justify-between gap-2">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", CARD_TONES[tone].tile)}>
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="rounded-full bg-canvas px-2.5 py-1 font-display text-xs font-semibold text-ink-soft">{chip}</span>
      </div>
      <h3 className="mt-4 font-display text-lg leading-snug font-extrabold">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {meta.map((item) => (
          <span key={item} className="rounded-full bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
            {item}
          </span>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 pt-5">
        <span className="min-w-0 wrap-break-word text-xs font-semibold text-ink-muted">{footer}</span>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary-700">
          {actionLabel}
          <ChevronRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
