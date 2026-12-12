import Link from "next/link";
import { MarkAllReadButton } from "@/components/pages/mark-all-read-button";
import { NOTIFICATION_STYLE } from "@/components/shell/notification-icon";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import type { CurrentUser } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { ICON_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

export async function NotificationsPage({ user }: { user: CurrentUser }) {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 60 }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  return (
    <>
      <PageHeader
        title="Notifikasi"
        description={unread > 0 ? `${unread} notifikasi belum dibaca.` : "Semua notifikasi sudah dibaca."}
        actions={unread > 0 ? <MarkAllReadButton /> : undefined}
      />
      <Card padding="sm">
        {items.length === 0 ? (
          <EmptyState title="Belum ada notifikasi" description="Info tugas, nilai, dan pengumuman akan muncul di sini." />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((n) => {
              const { icon: Icon, tone } = NOTIFICATION_STYLE[n.type];
              const body = (
                <div className="flex items-start gap-3 px-3 py-3.5">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-2xl", ICON_TONES[tone])}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm", n.readAt ? "text-ink-soft" : "font-semibold text-ink")}>{n.title}</p>
                    {n.body && <p className="mt-0.5 text-sm text-ink-muted">{n.body}</p>}
                    <p className="mt-1 text-xs text-ink-muted">{formatDateTime(n.createdAt)}</p>
                  </div>
                  {!n.readAt && <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-primary-500" aria-label="Belum dibaca" />}
                </div>
              );
              return (
                <li key={n.id}>
                  {n.link ? (
                    <Link href={n.link} className="block rounded-2xl transition hover:bg-slate-50">
                      {body}
                    </Link>
                  ) : (
                    body
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
