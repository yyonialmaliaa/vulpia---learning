import type { ReactNode } from "react";
import { Foxy } from "@/components/brand/foxy";
import { cn } from "@/lib/utils";

/** sleep saat masih kosong, cheer saat kosong karena semuanya beres, thinking saat pencarian tidak menemukan apa pun */
export type EmptyPose = "sleep" | "cheer" | "thinking";

export function EmptyState({
  title,
  description,
  action,
  pose = "sleep",
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  pose?: EmptyPose;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-2xl bg-canvas px-6 py-8 text-center", className)}>
      <Foxy variant={pose} alt="" sizes="140px" className="h-24 w-auto" />
      <div>
        <p className="font-display font-semibold text-ink">{title}</p>
        {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
