import { cn, hashString, initials } from "@/lib/utils";

const TONES = [
  "bg-primary-200 text-primary-900",
  "bg-secondary-300 text-secondary-950",
  "bg-peach-200 text-tertiary-900",
  "bg-periwinkle-200 text-periwinkle-700",
  "bg-tertiary-200 text-tertiary-900",
];

const SIZES = {
  xs: "size-7 text-[10px]",
  sm: "size-9 text-xs",
  md: "size-11 text-sm",
  lg: "size-14 text-base",
  xl: "size-20 text-2xl",
};

export function Avatar({
  name,
  size = "md",
  className,
  labelled = false,
}: {
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
  /** true kalau nama tidak ditampilkan di dekatnya */
  labelled?: boolean;
}) {
  return (
    <span
      role={labelled ? "img" : undefined}
      aria-label={labelled ? name : undefined}
      aria-hidden={labelled ? undefined : true}
      title={labelled ? name : undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold select-none",
        TONES[hashString(name) % TONES.length],
        SIZES[size],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
