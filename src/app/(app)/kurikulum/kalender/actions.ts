"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { dayInput, parseDay } from "@/lib/admin/periods";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { formatDayRange } from "@/lib/datetime";
import { EVENT_TYPE } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { fieldErrors, optionalText } from "@/lib/validation";

type EventField = "title" | "type" | "startDate" | "endDate" | "description";
export type EventFormState = { errors?: Partial<Record<EventField, string>>; error?: string; done?: boolean; message?: string } | undefined;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pilih tanggal.");
const eventSchema = z
  .object({
    title: z.string().trim().min(3, "Judul minimal 3 huruf.").max(120, "Judul terlalu panjang."),
    type: z.enum(["KEGIATAN", "LIBUR", "UJIAN", "PENILAIAN", "LAINNYA"], "Pilih jenis agenda."),
    startDate: day,
    endDate: day,
    description: optionalText(z.string().trim().max(500, "Keterangan maksimal 500 karakter.")),
  })
  .refine((d) => d.startDate <= d.endDate, { path: ["endDate"], message: "Tanggal selesai tidak boleh sebelum tanggal mulai." });

function readEvent(formData: FormData) {
  return eventSchema.safeParse(Object.fromEntries(["title", "type", "startDate", "endDate", "description"].map((k) => [k, formData.get(k) ?? ""])));
}

async function openYear(id: string) {
  const year = await prisma.academicYear.findUnique({ where: { id }, select: { id: true, name: true, status: true, startDate: true, endDate: true } });
  return year && year.status !== "ARCHIVED" ? year : null;
}

export async function saveEvent(_: EventFormState, formData: FormData): Promise<EventFormState> {
  const user = await requireRole("KURIKULUM");
  const eventId = String(formData.get("eventId") ?? "");
  const year = await openYear(String(formData.get("academicYearId") ?? ""));
  if (!year) return { error: "Tahun ajaran tidak ditemukan atau sudah diarsipkan." };
  const parsed = readEvent(formData);
  if (!parsed.success) return { errors: fieldErrors<EventField>(parsed.error) };
  const data = parsed.data;
  if (data.startDate < dayInput(year.startDate) || data.endDate > dayInput(year.endDate)) {
    return { errors: { startDate: `Agenda harus di dalam tahun ajaran ${year.name} (${formatDayRange(year.startDate, year.endDate)}).` } };
  }

  const values = {
    title: data.title,
    type: data.type,
    startDate: parseDay(data.startDate),
    endDate: parseDay(data.endDate),
    description: data.description ?? null,
  };
  let id = eventId;
  if (eventId) {
    const updated = await prisma.academicEvent.updateMany({ where: { id: eventId, academicYearId: year.id }, data: values });
    if (updated.count === 0) return { error: "Agenda tidak ditemukan." };
  } else {
    id = (await prisma.academicEvent.create({ data: { ...values, academicYearId: year.id, createdById: user.id }, select: { id: true } })).id;
  }
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: eventId ? "event.update" : "event.create",
    entityType: "AcademicEvent",
    entityId: id,
    summary: `${eventId ? "Mengubah" : "Menambahkan"} agenda ${EVENT_TYPE[data.type].label.toLowerCase()} "${data.title}" (${formatDayRange(values.startDate, values.endDate)})`,
  });
  refresh();
  return { done: true, message: eventId ? "Agenda diperbarui." : `Agenda "${data.title}" ditambahkan.` };
}

export async function deleteEvent(_: EventFormState, formData: FormData): Promise<EventFormState> {
  const user = await requireRole("KURIKULUM");
  const id = String(formData.get("eventId") ?? "");
  const event = await prisma.academicEvent.findUnique({ where: { id }, select: { id: true, title: true, academicYear: { select: { status: true } } } });
  if (!event || event.academicYear.status === "ARCHIVED") return { error: "Agenda tidak ditemukan atau tahun ajarannya sudah diarsipkan." };

  await prisma.academicEvent.delete({ where: { id } });
  await writeAudit({ actorId: user.id, actorRole: "KURIKULUM", action: "event.delete", entityType: "AcademicEvent", entityId: id, summary: `Menghapus agenda "${event.title}"` });
  refresh();
  return { done: true };
}
