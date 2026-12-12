import type { ComponentProps } from "react";
import { SOFT_TONES, type Tone } from "@/lib/tones";
import { cn } from "@/lib/utils";

const EXTRA = {
  dark: "bg-ink text-white",
  white: "bg-white/85 text-ink",
  outline: "bg-transparent text-ink-soft ring-1 ring-inset ring-slate-300",
};

export type BadgeTone = Tone | keyof typeof EXTRA;

export function Badge({ tone = "slate", className, ...props }: ComponentProps<"span"> & { tone?: BadgeTone }) {
  const toneClass = tone in EXTRA ? EXTRA[tone as keyof typeof EXTRA] : SOFT_TONES[tone as Tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0",
        toneClass,
        className,
      )}
      {...props}
    />
  );
}
