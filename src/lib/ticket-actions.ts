"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { requireRole, requireUser } from "@/lib/auth/dal";
import { isRole, ROLE_META, ROLE_ORDER, type Role } from "@/lib/auth/roles";
import { prisma } from "@/lib/prisma";
import { pickFiles, storeUploads, validateUploads } from "@/lib/storage/uploads";
import { fieldErrors } from "@/lib/validation";

type TicketField = "title" | "category" | "description" | "files";
export type TicketState = { errors?: Partial<Record<TicketField, string>>; error?: string; message?: string } | undefined;

const schema = z.object({
  title: z.string().trim().min(5, "Judul minimal 5 huruf.").max(160, "Judul terlalu panjang."),
  category: z.enum(["LOGIN", "BUG", "DATA", "REQUEST", "OTHER"], "Pilih jenis kendala."),
  description: z.string().trim().min(10, "Ceritakan kendalanya minimal 10 huruf.").max(3000, "Cerita terlalu panjang."),
});

/** Halaman bantuan pelapor, mengikuti peran utamanya selain admin */
function helpPath(roles: Role[], ticketId: string) {
  const role = ROLE_ORDER.find((r) => r !== "ADMIN" && roles.includes(r));
  return role ? `/${ROLE_META[role].slug}/bantuan/${ticketId}` : `/admin/laporan-kendala/${ticketId}`;
}

async function notifyAdmins(title: string, body: string, ticketId: string, except?: string) {
  const admins = await prisma.user.findMany({ where: { isActive: true, roles: { has: "ADMIN" }, ...(except ? { id: { not: except } } : {}) }, select: { id: true } });
  await prisma.notification.createMany({ data: admins.map((a) => ({ userId: a.id, type: "SYSTEM" as const, title, body, link: `/admin/laporan-kendala/${ticketId}` })) });
}

export async function createTicket(_: TicketState, formData: FormData): Promise<TicketState> {
  const user = await requireUser();
  const as = formData.get("as");
  if (!isRole(as) || as === "ADMIN" || !user.roles.includes(as)) return { error: "Kamu tidak bisa membuat laporan dari halaman ini." };
  const parsed = schema.safeParse(Object.fromEntries(["title", "category", "description"].map((k) => [k, formData.get(k) ?? ""])));
  if (!parsed.success) return { errors: fieldErrors<TicketField>(parsed.error) };
  const files = pickFiles(formData, "files");
  const uploadError = await validateUploads(files, 3);
  if (uploadError) return { errors: { files: uploadError } };

  const ticket = await prisma.supportTicket.create({ data: { ...parsed.data, reporterId: user.id }, select: { id: true } });
  try {
    if (files.length) await storeUploads(files, user.id, { supportTicketId: ticket.id });
  } catch (error) {
    await prisma.supportTicket.delete({ where: { id: ticket.id } });
    return { errors: { files: error instanceof Error ? error.message : "File gagal disimpan." } };
  }
  await notifyAdmins("Laporan kendala baru", `${parsed.data.title} dari ${user.name}`, ticket.id);
  redirect(`/${ROLE_META[as].slug}/bantuan/${ticket.id}?disimpan=baru`);
}

export async function replyTicket(_: TicketState, formData: FormData): Promise<TicketState> {
  const user = await requireUser();
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: String(formData.get("ticketId") ?? "") },
    select: { id: true, title: true, status: true, reporterId: true, assigneeId: true, reporter: { select: { roles: true } } },
  });
  const admin = user.roles.includes("ADMIN");
  if (!ticket || (ticket.reporterId !== user.id && !admin)) return { error: "Laporan tidak ditemukan." };
  if (ticket.status === "CLOSED") return { error: "Laporan ini sudah ditutup. Buat laporan baru kalau masalahnya muncul lagi." };
  const message = String(formData.get("message") ?? "").trim();
  if (message.length < 2) return { error: "Tulis balasan dulu." };
  if (message.length > 2000) return { error: "Balasan terlalu panjang." };

  const fromAdmin = admin && ticket.reporterId !== user.id;
  const status = fromAdmin ? (ticket.status === "OPEN" ? "IN_PROGRESS" : ticket.status) : ticket.status === "RESOLVED" ? "IN_PROGRESS" : ticket.status;
  await prisma.$transaction([
    prisma.supportTicketReply.create({ data: { ticketId: ticket.id, authorId: user.id, message: message.slice(0, 2000) } }),
    prisma.supportTicket.update({
      where: { id: ticket.id },
      data: { status, ...(fromAdmin && !ticket.assigneeId ? { assigneeId: user.id } : {}), ...(status !== "RESOLVED" ? { resolvedAt: null } : {}) },
    }),
  ]);
  if (fromAdmin) {
    await prisma.notification.create({
      data: { userId: ticket.reporterId, type: "SYSTEM", title: `Balasan untuk laporanmu: ${ticket.title}`, body: message.slice(0, 140), link: helpPath(ticket.reporter.roles, ticket.id) },
    });
  } else if (ticket.assigneeId) {
    await prisma.notification.create({
      data: { userId: ticket.assigneeId, type: "SYSTEM", title: `Balasan pelapor: ${ticket.title}`, body: message.slice(0, 140), link: `/admin/laporan-kendala/${ticket.id}` },
    });
  } else {
    await notifyAdmins(`Balasan pelapor: ${ticket.title}`, message.slice(0, 140), ticket.id, user.id);
  }
  refresh();
  return { message: "Balasan terkirim." };
}

export async function updateTicket(_: TicketState, formData: FormData): Promise<TicketState> {
  const user = await requireRole("ADMIN");
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: String(formData.get("ticketId") ?? "") },
    select: { id: true, title: true, status: true, reporterId: true, reporter: { select: { roles: true } } },
  });
  if (!ticket) return { error: "Laporan tidak ditemukan." };
  const status = String(formData.get("status") ?? "");
  const priority = String(formData.get("priority") ?? "");
  const assignee = String(formData.get("assignee") ?? "");
  if (!["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].includes(status) || !["LOW", "NORMAL", "HIGH"].includes(priority)) return { error: "Status atau prioritas tidak dikenal." };
  const assigneeId = assignee === "saya" ? user.id : assignee === "" ? null : undefined;
  if (assigneeId === undefined) {
    const other = await prisma.user.findFirst({ where: { id: assignee, roles: { has: "ADMIN" }, isActive: true }, select: { id: true } });
    if (!other) return { error: "Penanggung jawab harus admin aktif." };
  }

  const nextStatus = status as "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  await prisma.supportTicket.update({
    where: { id: ticket.id },
    data: {
      status: nextStatus,
      priority: priority as "LOW" | "NORMAL" | "HIGH",
      assigneeId: assigneeId === undefined ? assignee : assigneeId,
      resolvedAt: nextStatus === "RESOLVED" ? (ticket.status === "RESOLVED" ? undefined : new Date()) : nextStatus === "CLOSED" ? undefined : null,
    },
  });
  if (nextStatus !== ticket.status) {
    await writeAudit({
      actorId: user.id,
      actorRole: "ADMIN",
      action: nextStatus === "RESOLVED" ? "ticket.resolve" : "ticket.update",
      entityType: "SupportTicket",
      entityId: ticket.id,
      summary: `${nextStatus === "RESOLVED" ? "Menyelesaikan" : "Mengubah status"} laporan kendala: ${ticket.title}`,
      metadata: { before: ticket.status, after: nextStatus },
    });
    if (nextStatus === "RESOLVED" || nextStatus === "CLOSED") {
      await prisma.notification.create({
        data: {
          userId: ticket.reporterId,
          type: "SYSTEM",
          title: nextStatus === "RESOLVED" ? `Laporanmu sudah ditangani: ${ticket.title}` : `Laporanmu ditutup: ${ticket.title}`,
          body: nextStatus === "RESOLVED" ? "Kalau masalahnya masih ada, balas di laporan itu." : "Buat laporan baru kalau masalahnya muncul lagi.",
          link: helpPath(ticket.reporter.roles, ticket.id),
        },
      });
    }
  }
  refresh();
  return { message: "Laporan diperbarui." };
}
