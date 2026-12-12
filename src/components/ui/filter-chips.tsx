import Link from "next/link";
import { cn } from "@/lib/utils";

export type FilterChip = { key: string; label: string; href: string; active: boolean; count?: number; badge?: string };

/** Deretan pilihan filter berbentuk pil, yang terpilih berwarna gelap */
export function FilterChips({ label, chips, surface = "canvas" }: { label: string; chips: FilterChip[]; surface?: "canvas" | "white" }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {chips.map((chip) => (
        <Link
          key={chip.key || "semua"}
          href={chip.href}
          aria-current={chip.active ? "page" : undefined}
          className={cn(
            "inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-3.5 py-2 text-sm font-medium transition",
            chip.active
              ? "bg-ink text-white"
              : surface === "white"
                ? "bg-white text-ink-soft shadow-card hover:bg-primary-50 hover:text-primary-700"
                : "bg-canvas text-ink-soft hover:bg-primary-50 hover:text-primary-700",
          )}
        >
          {chip.label}
          {chip.count !== undefined && (
            <span className={cn("rounded-md px-1.5 py-0.5 text-xs tabular-nums", chip.active ? "bg-white/15" : surface === "white" ? "bg-canvas" : "bg-white")}>{chip.count}</span>
          )}
          {chip.badge && <span className={cn("rounded-md px-1.5 py-0.5 text-[11px]", chip.active ? "bg-white/15" : "bg-canvas")}>{chip.badge}</span>}
        </Link>
      ))}
    </nav>
  );
}
