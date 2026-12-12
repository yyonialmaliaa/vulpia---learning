import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

/** Materi terakhir yang dibuka, supaya bisa langsung dilanjutkan */
export function ResumeCard({
  href,
  code,
  eyebrow,
  title,
  subtitle,
}: {
  href: string;
  code: string;
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  const { icon: Icon, tone } = subjectStyle(code);

  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl bg-primary-50 p-4 ring-1 ring-primary-100 transition hover:bg-primary-100"
    >
      <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", CARD_TONES[tone].tile)}>
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block wrap-break-word font-display text-[11px] font-bold text-primary-700">{eyebrow}</span>
        <span className="block wrap-break-word font-display font-bold">{title}</span>
        <span className="block wrap-break-word text-xs text-ink-soft">{subtitle}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
