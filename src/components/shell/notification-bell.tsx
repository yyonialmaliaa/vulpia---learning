"use client";

import { Bell, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useId, useOptimistic, useRef, useState, useTransition } from "react";
import { NOTIFICATION_STYLE } from "@/components/shell/notification-icon";
import { useDismiss } from "@/components/shell/use-dismiss";
import type { NotificationType } from "@/generated/prisma/enums";
import { timeAgo } from "@/lib/datetime";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/notifications";
import { ICON_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type BellNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: string;
};

export function NotificationBell({
  items,
  unreadCount,
  allHref,
}: {
  items: BellNotification[];
  unreadCount: number;
  allHref: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const [, startTransition] = useTransition();
  const [state, markLocal] = useOptimistic(
    { items, unreadCount },
    (current, id: string | "all") => {
      if (id === "all") return { items: current.items.map((n) => ({ ...n, read: true })), unreadCount: 0 };
      const target = current.items.find((n) => n.id === id);
      if (!target || target.read) return current;
      return {
        items: current.items.map((n) => (n.id === id ? { ...n, read: true } : n)),
        unreadCount: Math.max(0, current.unreadCount - 1),
      };
    },
  );

  const markAll = () =>
    startTransition(async () => {
      markLocal("all");
      await markAllNotificationsRead();
    });

  const markOne = (id: string) =>
    startTransition(async () => {
      markLocal(id);
      await markNotificationRead(id);
    });

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={state.unreadCount > 0 ? `Notifikasi, ${state.unreadCount} belum dibaca` : "Notifikasi"}
        className="relative grid size-11 place-items-center rounded-full bg-white text-ink shadow-card transition hover:bg-primary-50"
      >
        <Bell className="size-5" aria-hidden />
        {state.unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1 font-display text-[10px] font-bold text-white ring-2 ring-canvas">
            {state.unreadCount > 99 ? "99+" : state.unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          className="fixed inset-x-3 top-[4.5rem] z-50 rounded-3xl bg-white shadow-pop ring-1 ring-line motion-safe:animate-fade-up sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-2">
            <p className="font-display font-bold">Notifikasi</p>
            {state.unreadCount > 0 && (
              <button
                type="button"
                onClick={markAll}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-primary-700 transition hover:bg-primary-50"
              >
                <CheckCheck className="size-4" aria-hidden />
                Tandai semua dibaca
              </button>
            )}
          </div>

          {state.items.length === 0 ? (
            <p className="px-5 pt-2 pb-6 text-sm text-ink-muted">Belum ada notifikasi.</p>
          ) : (
            <ul className="max-h-[min(60vh,420px)] overflow-y-auto px-2 pb-2">
              {state.items.map((n) => {
                const { icon: Icon, tone } = NOTIFICATION_STYLE[n.type];
                const content = (
                  <>
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", ICON_TONES[tone])}>
                      <Icon className="size-[18px]" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm leading-snug", n.read ? "text-ink-soft" : "font-semibold text-ink")}>
                        {n.title}
                      </span>
                      {n.body && <span className="mt-0.5 text-xs text-ink-muted">{n.body}</span>}
                      <span className="mt-1 block text-[11px] text-ink-muted">{timeAgo(new Date(n.createdAt))}</span>
                    </span>
                    {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary-500" aria-label="Belum dibaca" />}
                  </>
                );
                const className = "flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-slate-50";
                return (
                  <li key={n.id}>
                    {n.link ? (
                      <Link
                        href={n.link}
                        className={className}
                        onClick={() => {
                          markOne(n.id);
                          close();
                        }}
                      >
                        {content}
                      </Link>
                    ) : (
                      <button type="button" className={className} onClick={() => markOne(n.id)}>
                        {content}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-line p-2">
            <Link
              href={allHref}
              onClick={close}
              className="block rounded-2xl px-3 py-2.5 text-center font-display text-sm font-semibold text-primary-700 transition hover:bg-primary-50"
            >
              Lihat semua notifikasi
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
