"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { prisma } from "@/lib/prisma";
import { pickFiles, removeStoredFiles, storeUploads, validateUploads } from "@/lib/storage/uploads";
import { fieldErrors, optionalText } from "@/lib/validation";

type ModuleField = "title" | "description" | "files";
export type ModuleState = { errors?: Partial<Record<ModuleField, string>>; error?: string } | undefined;

const schema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 huruf.").max(160, "Judul terlalu panjang."),
  description: optionalText(z.string().trim().max(2000, "Ringkasan terlalu panjang.")),
});

/** Modul ajar baru atau revisi. Setiap simpan masuk antrean review kurikulum lagi. */
export async function saveTeachingModule(_: ModuleState, formData: FormData): Promise<ModuleState> {
  const user = await requireTeacher();
  const course = await getTeacherCourse(String(formData.get("courseId") ?? ""), user.teacherId);
  if (!course || course.semester.status === "ARCHIVED") return { error: "Kelas tidak ditemukan atau semesternya sudah diarsipkan." };
  const moduleId = String(formData.get("moduleId") ?? "");
  const existing = moduleId
    ? await prisma.teachingModule.findFirst({ where: { id: moduleId, courseId: course.id, teacherId: user.teacherId }, select: { id: true, _count: { select: { files: true } } } })
    : null;
  if (moduleId && !existing) return { error: "Modul ajar tidak ditemukan." };

  const parsed = schema.safeParse({ title: formData.get("title") ?? "", description: formData.get("description") ?? "" });
  if (!parsed.success) return { errors: fieldErrors<ModuleField>(parsed.error) };
  const files = pickFiles(formData, "files");
  const uploadError = await validateUploads(files);
  if (uploadError) return { errors: { files: uploadError } };
  const removeIds = formData.getAll("removeFileIds").map(String);
  const remaining = (existing?._count.files ?? 0) - removeIds.length + files.length;
  if (remaining < 1) return { errors: { files: "Lampirkan file modul ajar, misalnya PDF atau DOCX." } };

  const values = { title: parsed.data.title, description: parsed.data.description ?? null, status: "SUBMITTED" as const, reviewedAt: null, reviewedById: null };
  const id = existing
    ? (await prisma.teachingModule.update({ where: { id: existing.id }, data: values, select: { id: true } })).id
    : (await prisma.teachingModule.create({ data: { ...values, courseId: course.id, teacherId: user.teacherId }, select: { id: true } })).id;
  try {
    if (files.length) await storeUploads(files, user.id, { teachingModuleId: id });
  } catch (error) {
    if (!existing) await prisma.teachingModule.delete({ where: { id } });
    return { errors: { files: error instanceof Error ? error.message : "File gagal disimpan." } };
  }
  if (removeIds.length) await removeStoredFiles({ id: { in: removeIds }, teachingModuleId: id });

  // Modul milik staf kurikulum sendiri direview kepala sekolah
  const curriculum = await prisma.user.findMany({ where: { isActive: true, roles: { has: "KURIKULUM" }, id: { not: user.id } }, select: { id: true } });
  const principals = curriculum.length ? [] : await prisma.user.findMany({ where: { isActive: true, roles: { has: "KEPALA_SEKOLAH" } }, select: { id: true } });
  const title = existing ? "Revisi modul ajar menunggu review" : "Modul ajar baru menunggu review";
  const body = `${parsed.data.title} dari ${user.name}`;
  await prisma.notification.createMany({
    data: [
      ...curriculum.map((r) => ({ userId: r.id, type: "SYSTEM" as const, title, body, link: "/kurikulum/monitoring?tab=modul" })),
      ...principals.map((r) => ({ userId: r.id, type: "SYSTEM" as const, title, body, link: `/kepala-sekolah/evaluasi-guru/${user.teacherId}` })),
    ],
  });
  redirect(`/guru/kelas/${course.id}?tab=modul&disimpan=${existing ? "revisi" : "baru"}`);
}
