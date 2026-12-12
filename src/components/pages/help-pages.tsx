import { ArrowLeft, ChevronRight, LifeBuoy } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NewTicketForm, ReplyForm } from "@/components/support/ticket-forms";
import { TicketThread } from "@/components/support/ticket-thread";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import type { CurrentUser } from "@/lib/auth/dal";
import { ROLE_META, type Role } from "@/lib/auth/roles";
import { formatDateTime } from "@/lib/datetime";
import { TICKET_CATEGORY, TICKET_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { uploadRules } from "@/lib/storage/uploads";

export async function HelpPage({ role, user }: { role: Role; user: CurrentUser }) {
  const base = `/${ROLE_META[role].slug}/bantuan`;
  const [tickets, rules] = await Promise.all([
    prisma.supportTicket.findMany({
      where: { reporterId: user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, category: true, status: true, updatedAt: true, _count: { select: { replies: true } } },
    }),
    uploadRules(),
  ]);
  return (
    <>
      <PageHeader title="Bantuan" description="Laporkan kendala ke admin sekolah: tidak bisa login, ada yang error, data salah, atau usul fitur. Balasan admin masuk ke notifikasimu." />
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-7">
          <h2 className="mb-3 font-display text-lg font-bold">Laporanku</h2>
          {tickets.length === 0 ? (
            <Card>
              <EmptyState pose="cheer" title="Belum ada laporan" description="Semoga semuanya lancar. Kalau ada kendala, laporkan lewat form di samping." />
            </Card>
          ) : (
            <ul className="space-y-2">
              {tickets.map((t) => (
                <li key={t.id}>
                  <Link href={`${base}/${t.id}`} className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200">
                    <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-peach-200 text-tertiary-900">
                      <LifeBuoy className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block wrap-break-word font-display font-bold">{t.title}</span>
                      <span className="block wrap-break-word text-xs text-ink-muted">
                        {TICKET_CATEGORY[t.category]} · {formatDateTime(t.updatedAt)}
                        {t._count.replies > 0 && ` · ${t._count.replies} balasan`}
                      </span>
                    </span>
                    <Badge tone={TICKET_STATUS[t.status].tone} className="shrink-0">
                      {TICKET_STATUS[t.status].label}
                    </Badge>
                    <ChevronRight className="hidden size-5 shrink-0 text-ink-muted sm:block" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Card className="min-w-0 xl:col-span-5 xl:self-start">
          <CardHeader title="Laporkan kendala" />
          <NewTicketForm as={role} rules={rules} />
        </Card>
      </div>
    </>
  );
}

export async function HelpTicketPage({ role, user, ticketId, notice }: { role: Role; user: CurrentUser; ticketId: string; notice?: string }) {
  const ticket = await prisma.supportTicket.findFirst({
    where: { id: ticketId, reporterId: user.id },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      status: true,
      createdAt: true,
      reporter: { select: { name: true } },
      files: { select: { id: true, originalName: true, size: true, mimeType: true } },
      replies: { orderBy: { createdAt: "asc" }, select: { id: true, message: true, createdAt: true, author: { select: { name: true, roles: true } } } },
    },
  });
  if (!ticket) notFound();
  return (
    <>
      <Link href={`/${ROLE_META[role].slug}/bantuan`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Bantuan
      </Link>
      <div className="mb-6">
        <h1 className="font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{ticket.title}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge tone={TICKET_STATUS[ticket.status].tone}>{TICKET_STATUS[ticket.status].label}</Badge>
          <Badge tone="outline">{TICKET_CATEGORY[ticket.category]}</Badge>
        </div>
      </div>
      {notice === "baru" && (
        <Alert kind="success" className="mb-6">
          Laporan terkirim ke admin. Balasannya akan masuk ke notifikasimu.
        </Alert>
      )}
      <Card className="max-w-3xl">
        <TicketThread
          description={ticket.description}
          reporter={ticket.reporter.name}
          createdAt={ticket.createdAt}
          files={ticket.files}
          replies={ticket.replies.map((r) => ({ id: r.id, body: r.message, at: r.createdAt, author: { name: r.author.name, admin: r.author.roles.includes("ADMIN") } }))}
        />
        <div className="mt-6 border-t border-line pt-5">
          {ticket.status === "CLOSED" ? (
            <p className="text-sm text-ink-muted">Laporan ini sudah ditutup. Buat laporan baru kalau masalahnya muncul lagi.</p>
          ) : (
            <>
              {ticket.status === "RESOLVED" && <p className="mb-3 text-sm text-ink-soft">Admin menandai laporan ini sudah ditangani. Balas kalau masalahnya masih ada.</p>}
              <ReplyForm ticketId={ticket.id} />
            </>
          )}
        </div>
      </Card>
    </>
  );
}
