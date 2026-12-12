import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/foxy/foxy-mark.png"
      width={128}
      height={128}
      alt=""
      sizes="48px"
      className={cn("shrink-0", className ?? "size-10 rounded-[14px]")}
    />
  );
}

export function Logo({
  href = "/",
  className,
  tone = "dark",
  compact = false,
}: {
  href?: string;
  className?: string;
  tone?: "dark" | "light";
  compact?: boolean;
}) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 rounded-2xl", className)} aria-label="Vulpia Learning, ke beranda">
      <LogoMark />
      {!compact && (
        <span className={cn("font-display leading-none", tone === "light" ? "text-white" : "text-ink")}>
          <span className="block text-lg font-extrabold tracking-tight">Vulpia</span>
          <span className={cn("block text-xs font-semibold", tone === "light" ? "text-white/75" : "text-primary-600")}>
            Learning
          </span>
        </span>
      )}
    </Link>
  );
}
