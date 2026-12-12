"use client";

import { usePathname } from "next/navigation";
import type { Role } from "@/lib/auth/roles";
import { findNavItem } from "@/lib/navigation";

const EXTRA_TITLES: Record<string, string> = {
  profil: "Profil & keamanan",
  notifikasi: "Notifikasi",
};

export function TopbarTitle({ role, schoolName }: { role: Role; schoolName: string }) {
  const segment = usePathname().split("/")[2] ?? "dashboard";
  const title = EXTRA_TITLES[segment] ?? findNavItem(role, segment)?.label ?? "Vulpia Learning";

  return (
    <div className="min-w-0 flex-1">
      <p className="wrap-anywhere text-xs text-ink-muted">{schoolName}</p>
      <p className="wrap-break-word font-display text-base leading-tight font-extrabold tracking-tight lg:text-lg">{title}</p>
    </div>
  );
}
