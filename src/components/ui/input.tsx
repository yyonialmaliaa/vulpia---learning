import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const FIELD_CORE =
  "w-full rounded-xl bg-white text-ink ring-1 ring-inset ring-slate-300 transition " +
  "placeholder:text-ink-muted/70 hover:ring-slate-400 focus:ring-2 focus:ring-primary-500 focus:outline-none " +
  "aria-invalid:ring-red-300 aria-invalid:focus:ring-red-400 disabled:opacity-60";
const FIELD_BASE = `${FIELD_CORE} px-4 text-[15px]`;

export const FIELD = `h-11 ${FIELD_BASE}`;
/** Isian kecil di dalam baris daftar, lebarnya diatur pembungkus */
export const FIELD_COMPACT = `h-9 ${FIELD_CORE} px-2.5 text-sm`;

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("mb-1.5 block font-display text-sm font-semibold text-ink", className)} {...props} />;
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-red-600">
      {message}
    </p>
  );
}

export function Input({ icon: Icon, className, ...props }: ComponentProps<"input"> & { icon?: LucideIcon }) {
  return (
    <div className="relative">
      {Icon && (
        <Icon aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-ink-muted" />
      )}
      <input className={cn(FIELD, Icon && "pl-11", className)} {...props} />
    </div>
  );
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select className={cn(FIELD, "appearance-none pr-11", className)} {...props}>
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4 size-[18px] -translate-y-1/2 text-ink-muted" />
    </div>
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(FIELD_BASE, "block min-h-28 resize-y py-3 leading-relaxed", className)} {...props} />;
}
