"use client";

import { CheckCheck } from "lucide-react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { markAllNotificationsRead } from "@/lib/notifications";

export function MarkAllReadButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button variant="secondary" size="sm" disabled={pending} onClick={() => startTransition(() => markAllNotificationsRead())}>
      <CheckCheck aria-hidden />
      {pending ? "Menandai..." : "Tandai semua dibaca"}
    </Button>
  );
}
