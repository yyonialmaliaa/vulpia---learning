import { CircleAlert, CircleCheck, Info, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const KINDS: Record<"info" | "success" | "error", { icon: LucideIcon; className: string }> = {
  info: { icon: Info, className: "bg-periwinkle-50 text-periwinkle-700 ring-periwinkle-200" },
  success: { icon: CircleCheck, className: "bg-secondary-50 text-secondary-900 ring-secondary-200" },
  error: { icon: CircleAlert, className: "bg-red-50 text-red-800 ring-red-200" },
};

export function Alert({ kind = "info", children, className }: { kind?: keyof typeof KINDS; children: ReactNode; className?: string }) {
  const { icon: Icon, className: tone } = KINDS[kind];
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ring-inset", tone, className)}
    >
      <Icon className="mt-0.5 size-[18px] shrink-0" aria-hidden />
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}
