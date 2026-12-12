import { ChevronRight, LifeBuoy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import type { Prisma } from "@/generated/prisma/client";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_META, sortRoles } from "@/lib/auth/roles";
import { timeAgo } from "@/lib/datetime";
import { TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Laporan Kendala" };

const FILTERS: Record<string, { label: string; where: Prisma.SupportTicketWhereInput }> = {
  aktif: { label: "Perlu ditangani", where: { status: { in: ["OPEN", "IN_PROGRESS"] } } },
  baru: { label: "Baru", where: { status: "OPEN" } },
  selesai: { label: "Selesai", where: { status: "RESOLVED" } },
  ditutup: { label: "Ditutup", where: { status: "CLOSED" } },
};

export default async function AdminTicketsPage({ searchParams }: PageProps<"/admin/laporan-kendala">) {
  await requireRole("ADMIN");
  const { filter } = await searchParams;
  const key = typeof filter === "string" && filter in FILTERS ? filter : "aktif";
  const [tickets, counts] = await Promise.all([
    prisma.supportTicket.findMany({
      where: FILTERS[key].where,
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      take: 80,
      select: {
        id: true,
        title: true,
        category: true,
        priority: true,
        status: true,
        createdAt: true,
        reporter: { select: { name: true, roles: true } },
        assignee: { select: { name: true } },
        _count: { select: { replies: true } },
      },
    }),
    Promise.all(Object.values(FILTERS).map((f) => prisma.supportTicket.count({ where: f.where }))),
  ]);
  const keys = Object.keys(FILTERS);

  return (
    <>
      <PageHeader
        title="Laporan Kendala"
        description="Masalah teknis yang dilaporkan pengguna. Prioritas tinggi ada di atas, lalu yang paling lama menunggu."
      />
      <div className="mb-6">
        <FilterChips
          label="Saring laporan"
          surface="white"
          chips={keys.map((k, i) => ({ key: k, label: FILTERS[k].label, href: `/admin/laporan-kendala?filter=${k}`, active: k === key, count: counts[i] }))}
        />
      </div>
      {tickets.length === 0 ? (
        <Card>
          <EmptyState pose={key === "aktif" ? "cheer" : "sleep"} title={key === "aktif" ? "Tidak ada kendala yang menunggu" : "Belum ada laporan di sini"} />
        </Card>
      ) : (
        <ul className="space-y-2">
          {tickets.map((t) => (
            <li key={t.id}>
              <Link
                href={`/admin/laporan-kendala/${t.id}`}
                className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-peach-200 text-tertiary-900">
                  <LifeBuoy className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block wrap-break-word font-display font-bold">{t.title}</span>
                  <span className="block wrap-break-word text-xs text-ink-muted">
                    {t.reporter.name} ({ROLE_META[sortRoles(t.reporter.roles)[0]].label}) · {TICKET_CATEGORY[t.category]} · {timeAgo(t.createdAt)}
                    {t.assignee && ` · ditangani ${t.assignee.name}`}
                    {t._count.replies > 0 && ` · ${t._count.replies} balasan`}
                  </span>
                </span>
                <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
                  {t.priority !== "NORMAL" && <Badge tone={TICKET_PRIORITY[t.priority].tone}>{TICKET_PRIORITY[t.priority].label}</Badge>}
                  <Badge tone={TICKET_STATUS[t.status].tone}>{TICKET_STATUS[t.status].label}</Badge>
                </span>
                <ChevronRight className="hidden size-5 shrink-0 text-ink-muted sm:block" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
