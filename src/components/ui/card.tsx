import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const PADDING = { none: "", sm: "p-2 sm:p-3", md: "p-5 sm:p-6" };

/**
 * Padding dan latar diatur lewat prop, bukan className,
 * karena dua class Tailwind untuk properti yang sama tidak saling menimpa sesuai urutan tulisan.
 */
export function Card({
  className,
  padding = "md",
  surface = "bg-white",
  ...props
}: ComponentProps<"div"> & { padding?: keyof typeof PADDING; surface?: string }) {
  return <div className={cn("rounded-2xl shadow-card", surface, PADDING[padding], className)} {...props} />;
}

export function CardHeader({
  title,
  description,
  action,
  className,
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 id={id} className="font-display text-lg font-bold text-ink">
          {title}
        </h2>
        {description && <p className="mt-0.5 text-sm text-ink-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
