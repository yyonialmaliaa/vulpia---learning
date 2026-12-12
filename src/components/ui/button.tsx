import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  primary: "bg-primary-600 text-white hover:bg-primary-700",
  secondary: "bg-primary-50 text-primary-800 hover:bg-primary-100",
  inverted: "bg-ink text-white hover:bg-slate-800",
  outline: "bg-white text-ink ring-1 ring-inset ring-slate-300 hover:bg-slate-50",
  ghost: "text-ink-soft hover:bg-slate-100 hover:text-ink",
  lime: "bg-secondary-300 text-secondary-950 hover:bg-secondary-400",
  white: "bg-white text-ink ring-1 ring-inset ring-slate-200 hover:bg-slate-50",
  danger: "bg-red-600 text-white hover:bg-red-700",
} as const;

const SIZES = {
  sm: "min-h-8 px-3 py-1 text-[13px] [&_svg]:size-4",
  md: "min-h-10 px-4 py-2 text-sm [&_svg]:size-4",
  /** Setinggi input, untuk tombol di samping kolom isian */
  field: "min-h-11 px-5 py-2 text-sm [&_svg]:size-4",
  lg: "min-h-12 px-6 py-2.5 text-[15px] [&_svg]:size-[18px]",
  icon: "size-10 [&_svg]:size-5",
  "icon-sm": "size-8 [&_svg]:size-4",
} as const;

type StyleProps = {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  className?: string;
};

export function buttonStyles({ variant = "primary", size = "md", className }: StyleProps = {}) {
  return cn(
    "inline-flex max-w-full shrink-0 items-center justify-center gap-2 rounded-xl text-center leading-tight font-semibold select-none transition-colors duration-150",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & StyleProps) {
  return <button type={type} className={buttonStyles({ variant, size, className })} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & StyleProps) {
  return <Link className={buttonStyles({ variant, size, className })} {...props} />;
}
