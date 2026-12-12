import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const PLAN_TONES = {
  peach: { card: "bg-peach-200", icon: "text-tertiary-800" },
  periwinkle: { card: "bg-periwinkle-100", icon: "text-periwinkle-600" },
};

export type PlanTone = keyof typeof PLAN_TONES;
export type PlanMeta = { icon: LucideIcon; text: string };

/** Kartu pastel untuk hal berikutnya yang perlu dikerjakan, selalu tampil berpasangan */
export function PlanCard({
  href,
  tone,
  icon: Icon,
  iconLabel,
  chip,
  urgent = false,
  title,
  meta,
  footer,
  children,
}: {
  href: string;
  tone: PlanTone;
  icon: LucideIcon;
  iconLabel: string;
  chip: string;
  urgent?: boolean;
  title: string;
  meta: PlanMeta[];
  footer?: ReactNode;
  children?: ReactNode;
}) {
  const styles = PLAN_TONES[tone];

  return (
    <Link
      href={href}
      className={cn(
        "group flex min-w-0 flex-col rounded-2xl p-4 transition duration-200 hover:ring-1 hover:ring-primary-200 sm:p-5",
        styles.card,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn("text-xs font-semibold", urgent ? "text-red-700" : "text-ink-soft")}>{chip}</span>
        <Icon className={cn("size-[18px] shrink-0", styles.icon)} aria-label={iconLabel} />
      </div>
      <h3 className="mt-4 font-display text-base leading-snug font-extrabold sm:text-lg">{title}</h3>
      {meta.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-ink-soft">
          {meta.map((item) => (
            <li key={item.text} className="flex gap-1.5">
              <item.icon className="mt-px size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0">{item.text}</span>
            </li>
          ))}
        </ul>
      )}
      {children}
      <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs font-semibold">
        <span className="min-w-0 wrap-break-word">{footer}</span>
        <ChevronRight className="size-4 shrink-0 transition group-hover:translate-x-0.5" aria-hidden />
      </div>
    </Link>
  );
}

/** Dua kartu sejajar; kalau isinya cuma satu, kartu itu memenuhi baris di HP */
export function PlanGrid({ count, children }: { count: number; children: ReactNode }) {
  return <div className={cn("grid gap-3 sm:gap-4", count === 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2")}>{children}</div>;
}
