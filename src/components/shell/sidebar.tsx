"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { TipCard } from "@/components/dashboard/tip-card";
import { RoleSwitcher } from "@/components/shell/role-switcher";
import type { ShellUser } from "@/components/shell/types";
import { ROLE_META, roleHome, type Role } from "@/lib/auth/roles";
import { navHref, ROLE_TIPS, visibleNav } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function Sidebar({ role, user }: { role: Role; user: ShellUser }) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 p-3 lg:block print:hidden">
      <div className="flex h-full flex-col rounded-2xl bg-white shadow-card">
        <div className="px-5 pt-5 pb-4">
          <Logo href={roleHome(role)} />
        </div>

        <div className="px-5 pb-3">
          <span className="inline-flex items-center rounded-md bg-secondary-200 px-2 py-0.5 text-xs font-medium text-secondary-900">{ROLE_META[role].label}</span>
        </div>

        <nav aria-label="Menu utama" className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <ul className="space-y-1">
            {visibleNav(role, user).map((item) => {
              const href = navHref(role, item.segment);
              const active = pathname === href || pathname.startsWith(`${href}/`);
              const Icon = item.icon;
              return (
                <li key={item.segment}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      active ? "bg-primary-50 font-semibold text-primary-800 [&>svg]:text-primary-600" : "text-ink-soft hover:bg-slate-100 hover:text-ink",
                    )}
                  >
                    <Icon className="size-[19px] shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {!item.ready && (
                      <span title="Segera hadir" className={cn("size-1.5 shrink-0 rounded-full", active ? "bg-white/70" : "bg-slate-300")}>
                        <span className="sr-only">(segera hadir)</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          {visibleNav(role, user).some((item) => !item.ready) && (
            <p className="mt-3 flex items-center gap-2 px-3 text-[11px] text-ink-muted">
              <span className="size-1.5 rounded-full bg-slate-300" aria-hidden />
              Menu bertitik masih disiapkan
            </p>
          )}
        </nav>

        <div className="space-y-3 p-3">
          {user.roles.length > 1 && (
            <div className="rounded-3xl bg-canvas p-2">
              <p className="px-3 pt-2 pb-1 font-display text-xs font-semibold text-ink-muted">Ganti tampilan</p>
              <RoleSwitcher roles={user.roles} activeRole={role} />
            </div>
          )}
          <TipCard text={ROLE_TIPS[role]} />
        </div>
      </div>
    </aside>
  );
}
