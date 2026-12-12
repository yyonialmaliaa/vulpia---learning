import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReplyForm, TicketControls } from "@/components/support/ticket-forms";
import { TicketThread } from "@/components/support/ticket-thread";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_META, sortRoles } from "@/lib/auth/roles";
import { formatDateTime } from "@/lib/datetime";
import { TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Laporan Kendala" };

export default async function AdminTicketPage({ params }: PageProps<"/admin/laporan-kendala/[id]">) {
  await requireRole("ADMIN");
  const { id } = await params;
  const [ticket, admins] = await Promise.all([
    prisma.supportTicket.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        description: true,
        category: true,
        priority: true,
        status: true,
        createdAt: true,
        resolvedAt: true,
        assigneeId: true,
        reporter: { select: { id: true, name: true, username: true, nomorInduk: true, roles: true, isActive: true } },
        files: { select: { id: true, originalName: true, size: true, mimeType: true } },
        replies: { orderBy: { createdAt: "asc" }, select: { id: true, message: true, createdAt: true, author: { select: { name: true, roles: true } } } },
      },
    }),
    prisma.user.findMany({ where: { isActive: true, roles: { has: "ADMIN" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!ticket) notFound();

  return (
    <>
      <Link href="/admin/laporan-kendala" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Laporan Kendala
      </Link>
      <div className="mb-6">
        <h1 className="font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{ticket.title}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge tone={TICKET_STATUS[ticket.status].tone}>{TICKET_STATUS[ticket.status].label}</Badge>
          <Badge tone={TICKET_PRIORITY[ticket.priority].tone}>Prioritas {TICKET_PRIORITY[ticket.priority].label.toLowerCase()}</Badge>
          <Badge tone="outline">{TICKET_CATEGORY[ticket.category]}</Badge>
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="min-w-0 xl:col-span-8">
          <TicketThread
            description={ticket.description}
            reporter={ticket.reporter.name}
            createdAt={ticket.createdAt}
            files={ticket.files}
            replies={ticket.replies.map((r) => ({ id: r.id, body: r.message, at: r.createdAt, author: { name: r.author.name, admin: r.author.roles.includes("ADMIN") } }))}
          />
          <div className="mt-6 border-t border-line pt-5">
            {ticket.status === "CLOSED" ? <p className="text-sm text-ink-muted">Laporan sudah ditutup. Ubah status untuk membukanya lagi.</p> : <ReplyForm ticketId={ticket.id} />}
          </div>
        </Card>
        <div className="min-w-0 space-y-6 xl:col-span-4">
          <Card>
            <CardHeader title="Penanganan" description={ticket.resolvedAt ? `Ditangani ${formatDateTime(ticket.resolvedAt)}` : undefined} />
            <TicketControls ticketId={ticket.id} admins={admins} defaults={{ status: ticket.status, priority: ticket.priority, assignee: ticket.assigneeId ?? "" }} />
          </Card>
          <Card>
            <CardHeader title="Pelapor" />
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Nama</dt>
                <dd className="text-right font-semibold">{ticket.reporter.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Peran</dt>
                <dd className="text-right font-semibold">{sortRoles(ticket.reporter.roles).map((r) => ROLE_META[r].label).join(", ")}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Username</dt>
                <dd className="wrap-anywhere text-right font-semibold">{ticket.reporter.username}</dd>
              </div>
            </dl>
            <Link href={`/admin/pengguna/${ticket.reporter.id}`} className="mt-4 inline-block text-sm font-semibold text-primary-700 hover:text-primary-800">
              Buka akun pelapor
            </Link>
          </Card>
        </div>
      </div>
    </>
  );
}
