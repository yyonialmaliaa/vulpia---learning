"use client";

import { Grid2x2, LogOut, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { RoleSwitcher } from "@/components/shell/role-switcher";
import type { ShellUser } from "@/components/shell/types";
import { useDismiss } from "@/components/shell/use-dismiss";
import { logout } from "@/lib/auth/actions";
import { roleBase, type Role } from "@/lib/auth/roles";
import { navHref, visibleNav } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function BottomNav({ role, user }: { role: Role; user: ShellUser }) {
  const pathname = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setSheetOpen(false), []);
  useDismiss(sheetRef, sheetOpen, close);

  useEffect(() => {
    if (!sheetOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [sheetOpen]);

  const items = visibleNav(role, user);
  const primary = items.filter((item) => item.mobile).slice(0, 4);
  const isActive = (segment: string) => {
    const href = navHref(role, segment);
    return pathname === href || pathname.startsWith(`${href}/`);
  };
  const moreActive = !primary.some((item) => isActive(item.segment));

  return (
    <>
      <nav
        aria-label="Menu utama"
        className="fixed inset-x-3 bottom-3 z-40 rounded-2xl bg-white/95 p-1.5 shadow-pop ring-1 ring-line backdrop-blur-md lg:hidden print:hidden"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="grid grid-cols-5 gap-1">
          {primary.map((item) => {
            const active = isActive(item.segment);
            const Icon = item.icon;
            return (
              <li key={item.segment} className="min-w-0">
                <Link
                  href={navHref(role, item.segment)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors",
                    active ? "bg-primary-50 font-semibold text-primary-700" : "text-ink-muted hover:bg-slate-100 hover:text-ink",
                  )}
                >
                  <Icon className="size-5 shrink-0" aria-hidden />
                  <span className="max-w-full px-0.5 text-center leading-tight wrap-break-word">{item.short ?? item.label}</span>
                </Link>
              </li>
            );
          })}
          <li className="min-w-0">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-expanded={sheetOpen}
              className={cn(
                "flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-xl font-display text-[11px] font-semibold transition",
                moreActive && !sheetOpen ? "bg-primary-100 text-primary-700" : "text-ink-muted hover:bg-primary-50",
              )}
            >
              <Grid2x2 className="size-5" aria-hidden />
              Lainnya
            </button>
          </li>
        </ul>
      </nav>

      {sheetOpen && (
        <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] lg:hidden" role="presentation">
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Semua menu"
            className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[32px] bg-white p-4 pb-8 motion-safe:animate-fade-up"
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="font-display text-lg font-bold">Semua menu</p>
              <button
                type="button"
                onClick={close}
                aria-label="Tutup"
                className="grid size-10 place-items-center rounded-full bg-slate-100 text-ink-soft"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>

            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {items.map((item) => {
                const active = isActive(item.segment);
                const Icon = item.icon;
                return (
                  <li key={item.segment}>
                    <Link
                      href={navHref(role, item.segment)}
                      onClick={close}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-full flex-col items-center gap-2 rounded-3xl p-3 text-center transition",
                        active ? "bg-primary-500 text-white" : "bg-canvas text-ink hover:bg-primary-50",
                      )}
                    >
                      <Icon className="size-6" aria-hidden />
                      <span className="font-display text-xs leading-tight font-semibold">{item.label}</span>
                      {!item.ready && (
                        <span className={cn("text-[10px]", active ? "text-white/80" : "text-ink-muted")}>Segera</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>

            {user.roles.length > 1 && (
              <div className="mt-4 rounded-3xl bg-canvas p-2">
                <p className="px-3 pt-2 pb-1 font-display text-xs font-semibold text-ink-muted">Ganti tampilan</p>
                <RoleSwitcher roles={user.roles} activeRole={role} />
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link
                href={`${roleBase(role)}/profil`}
                onClick={close}
                className="flex items-center justify-center gap-2 rounded-full bg-canvas px-4 py-3 font-display text-sm font-semibold"
              >
                <UserRound className="size-[18px]" aria-hidden />
                Profil
              </Link>
              <form action={logout}>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-red-50 px-4 py-3 font-display text-sm font-semibold text-red-600"
                >
                  <LogOut className="size-[18px]" aria-hidden />
                  Keluar
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
