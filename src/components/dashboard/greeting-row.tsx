import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";

export function GreetingRow({ name, title, subtitle, aside }: { name: string; title: string; subtitle: string; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={name} size="lg" className="shrink-0" />
        <div className="min-w-0">
          <h1 className="wrap-break-word font-display text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h1>
          <p className="wrap-break-word text-sm text-ink-muted">{subtitle}</p>
        </div>
      </div>
      {aside && <div className="hidden shrink-0 sm:block">{aside}</div>}
    </div>
  );
}
