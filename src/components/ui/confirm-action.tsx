"use client";

import type { LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Tombol berisiko minta konfirmasi sekali lagi di tempat, tanpa jendela pop-up. Taruh di dalam form. */
export function ConfirmAction({
  label,
  confirmLabel,
  question,
  icon: Icon,
  danger = false,
  pending,
  trigger = "outline",
}: {
  label: string;
  confirmLabel: string;
  question: ReactNode;
  icon: LucideIcon;
  danger?: boolean;
  pending: boolean;
  trigger?: "outline" | "inverted" | "ghost";
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button variant={trigger} size="sm" onClick={() => setAsking(true)}>
        <Icon aria-hidden />
        {label}
      </Button>
    );
  }
  return (
    <div className="w-full rounded-2xl bg-white/80 p-3.5 ring-1 ring-line">
      <div className="text-sm">{question}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="submit" variant={danger ? "danger" : "inverted"} size="sm" disabled={pending}>
          {pending ? "Memproses..." : confirmLabel}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setAsking(false)} disabled={pending}>
          Batal
        </Button>
      </div>
    </div>
  );
}
