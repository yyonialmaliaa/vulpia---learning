"use client";

import { Check, Repeat2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { switchRole } from "@/lib/auth/actions";
import { ROLE_META, type Role } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";

function RoleOption({ role, active }: { role: Role; active: boolean }) {
  const { pending, data } = useFormStatus();
  const switching = pending && data?.get("role") === role;
  return (
    <button
      type="submit"
      name="role"
      value={role}
      disabled={active || pending}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm transition",
        active ? "bg-primary-50 text-primary-800" : "text-ink hover:bg-slate-50",
        pending && !switching && "opacity-60",
      )}
    >
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-xl",
          active ? "bg-primary-500 text-white" : "bg-slate-100 text-ink-soft",
        )}
      >
        {active ? <Check className="size-4" aria-hidden /> : <Repeat2 className="size-4" aria-hidden />}
      </span>
      <span className="min-w-0">
        <span className="block font-display font-semibold">{ROLE_META[role].label}</span>
        <span className="block text-xs text-ink-muted">{switching ? "Memindahkan..." : ROLE_META[role].description}</span>
      </span>
    </button>
  );
}

export function RoleSwitcher({ roles, activeRole }: { roles: Role[]; activeRole: Role }) {
  if (roles.length < 2) return null;
  return (
    <form action={switchRole} className="space-y-1">
      {roles.map((role) => (
        <RoleOption key={role} role={role} active={role === activeRole} />
      ))}
    </form>
  );
}
