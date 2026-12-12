"use client";

import { ChevronDown, LifeBuoy, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useCallback, useId, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { RoleSwitcher } from "@/components/shell/role-switcher";
import type { ShellUser } from "@/components/shell/types";
import { useDismiss } from "@/components/shell/use-dismiss";
import { logout } from "@/lib/auth/actions";
import { ROLE_META, roleBase, type Role } from "@/lib/auth/roles";
import { cn, firstName } from "@/lib/utils";

export function UserMenu({ user, role }: { user: ShellUser; role: Role }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Menu akun"
        className="flex items-center gap-2 rounded-full bg-white p-1 pr-1 shadow-card transition hover:bg-primary-50 sm:pr-3"
      >
        <Avatar name={user.name} size="sm" />
        <span className="hidden text-left sm:block">
          <span className="block max-w-36 truncate font-display text-sm leading-tight font-semibold">{firstName(user.name)}</span>
          <span className="block text-[11px] leading-tight text-ink-muted">{ROLE_META[role].label}</span>
        </span>
        <ChevronDown className={cn("hidden size-4 text-ink-muted transition sm:block", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div
          id={panelId}
          className="fixed inset-x-3 top-[4.5rem] z-50 rounded-3xl bg-white p-2 shadow-pop ring-1 ring-line motion-safe:animate-fade-up sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-80"
        >
          <div className="flex items-center gap-3 rounded-2xl bg-canvas p-3">
            <Avatar name={user.name} size="md" />
            <div className="min-w-0">
              <p className="wrap-break-word font-display font-semibold">{user.name}</p>
              <p className="wrap-anywhere text-xs text-ink-muted">{user.username}</p>
            </div>
          </div>

          {user.roles.length > 1 && (
            <div className="mt-2">
              <p className="px-3 pt-1 pb-1 font-display text-xs font-semibold text-ink-muted">Ganti tampilan</p>
              <RoleSwitcher roles={user.roles} activeRole={role} />
            </div>
          )}

          <div className="mt-2 border-t border-line pt-2">
            <Link
              href={`${roleBase(role)}/profil`}
              onClick={close}
              className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition hover:bg-slate-50"
            >
              <UserRound className="size-[18px] text-ink-soft" aria-hidden />
              Profil & keamanan
            </Link>
            {role !== "ADMIN" && (
              <Link
                href={`${roleBase(role)}/bantuan`}
                onClick={close}
                className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition hover:bg-slate-50"
              >
                <LifeBuoy className="size-[18px] text-ink-soft" aria-hidden />
                Bantuan dan laporan kendala
              </Link>
            )}
            <form action={logout}>
              <button
                type="submit"
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
              >
                <LogOut className="size-[18px]" aria-hidden />
                Keluar
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
