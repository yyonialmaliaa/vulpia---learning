"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { outcomeSchema, subjectSchema, type OutcomeField, type SubjectField } from "@/lib/curriculum/subjects";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

export type SubjectFormState = { errors?: Partial<Record<SubjectField, string>>; message?: string; saved?: boolean } | undefined;
export type OutcomeFormState = { errors?: Partial<Record<OutcomeField, string>>; error?: string; done?: boolean } | undefined;

const readSubject = (formData: FormData) =>
  subjectSchema.safeParse({
    code: formData.get("code") ?? "",
    name: formData.get("name") ?? "",
    group: formData.get("group") ?? "",
    description: formData.get("description") ?? "",
    isActive: formData.get("isActive") === "on",
  });

export async function createSubject(_: SubjectFormState, formData: FormData): Promise<SubjectFormState> {
  const user = await requireRole("KURIKULUM");
  const parsed = readSubject(formData);
  if (!parsed.success) return { errors: fieldErrors<SubjectField>(parsed.error) };
  const data = parsed.data;
  if (await prisma.subject.findUnique({ where: { code: data.code }, select: { id: true } })) {
    return { errors: { code: "Kode ini sudah dipakai mapel lain." } };
  }

  const subject = await prisma.subject.create({
    data: { code: data.code, name: data.name, group: data.group, description: data.description ?? null, isActive: data.isActive },
    select: { id: true },
  });
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: "subject.create",
    entityType: "Subject",
    entityId: subject.id,
    summary: `Menambahkan mapel ${data.name} (${data.code})`,
  });
  redirect(`/kurikulum/mapel/${subject.id}?baru=1`);
}

export async function updateSubject(_: SubjectFormState, formData: FormData): Promise<SubjectFormState> {
  const user = await requireRole("KURIKULUM");
  const id = String(formData.get("id") ?? "");
  const current = await prisma.subject.findUnique({ where: { id }, select: { id: true, code: true } });
  if (!current) return { message: "Mapel tidak ditemukan." };
  const parsed = readSubject(formData);
  if (!parsed.success) return { errors: fieldErrors<SubjectField>(parsed.error) };
  const data = parsed.data;
  if (data.code !== current.code && (await prisma.subject.findUnique({ where: { code: data.code }, select: { id: true } }))) {
    return { errors: { code: "Kode ini sudah dipakai mapel lain." } };
  }

  await prisma.subject.update({
    where: { id },
    data: { code: data.code, name: data.name, group: data.group, description: data.description ?? null, isActive: data.isActive },
  });
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: "subject.update",
    entityType: "Subject",
    entityId: id,
    summary: `Mengubah mapel ${data.name} (${data.code})${data.isActive ? "" : ", dinonaktifkan"}`,
  });
  refresh();
  return { saved: true, message: "Perubahan tersimpan." };
}

const readOutcome = (formData: FormData) =>
  outcomeSchema.safeParse({ code: formData.get("code") ?? "", phase: formData.get("phase") ?? "", description: formData.get("description") ?? "" });

export async function saveOutcome(_: OutcomeFormState, formData: FormData): Promise<OutcomeFormState> {
  const user = await requireRole("KURIKULUM");
  const subjectId = String(formData.get("subjectId") ?? "");
  const outcomeId = String(formData.get("outcomeId") ?? "");
  const subject = await prisma.subject.findUnique({ where: { id: subjectId }, select: { id: true, name: true } });
  if (!subject) return { error: "Mapel tidak ditemukan." };
  const parsed = readOutcome(formData);
  if (!parsed.success) return { errors: fieldErrors<OutcomeField>(parsed.error) };
  const data = parsed.data;

  const duplicate = await prisma.learningOutcome.findFirst({
    where: { subjectId, code: data.code, id: outcomeId ? { not: outcomeId } : undefined },
    select: { id: true },
  });
  if (duplicate) return { errors: { code: "Kode TP ini sudah ada di mapel ini." } };

  if (outcomeId) {
    const updated = await prisma.learningOutcome.updateMany({
      where: { id: outcomeId, subjectId },
      data: { code: data.code, phase: data.phase ?? null, description: data.description },
    });
    if (updated.count === 0) return { error: "Tujuan pembelajaran tidak ditemukan." };
  } else {
    const last = await prisma.learningOutcome.aggregate({ where: { subjectId }, _max: { order: true } });
    await prisma.learningOutcome.create({
      data: { subjectId, code: data.code, phase: data.phase ?? null, description: data.description, order: (last._max.order ?? -1) + 1 },
    });
  }
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: outcomeId ? "outcome.update" : "outcome.create",
    entityType: "Subject",
    entityId: subjectId,
    summary: `${outcomeId ? "Mengubah" : "Menambahkan"} tujuan pembelajaran ${data.code} untuk ${subject.name}`,
  });
  refresh();
  return { done: true };
}

export async function deleteOutcome(_: OutcomeFormState, formData: FormData): Promise<OutcomeFormState> {
  const user = await requireRole("KURIKULUM");
  const outcomeId = String(formData.get("outcomeId") ?? "");
  const outcome = await prisma.learningOutcome.findUnique({ where: { id: outcomeId }, select: { id: true, code: true, subjectId: true, subject: { select: { name: true } } } });
  if (!outcome) return { error: "Tujuan pembelajaran tidak ditemukan." };

  await prisma.learningOutcome.delete({ where: { id: outcomeId } });
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: "outcome.delete",
    entityType: "Subject",
    entityId: outcome.subjectId,
    summary: `Menghapus tujuan pembelajaran ${outcome.code} dari ${outcome.subject.name}`,
  });
  refresh();
  return { done: true };
}
