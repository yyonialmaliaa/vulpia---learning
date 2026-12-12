"use server";

import { refresh } from "next/cache";
import { teacherProfileSchema, type TeacherProfileField } from "@/lib/admin/profiles";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

export type TeacherProfileState = { errors?: Partial<Record<TeacherProfileField, string>>; message?: string; saved?: boolean } | undefined;

export async function updateTeacherProfile(_: TeacherProfileState, formData: FormData): Promise<TeacherProfileState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const teacher = await prisma.teacher.findUnique({ where: { id }, select: { id: true, user: { select: { name: true } } } });
  if (!teacher) return { message: "Guru tidak ditemukan." };

  const parsed = teacherProfileSchema.safeParse({
    nuptk: formData.get("nuptk") ?? "",
    position: formData.get("position") ?? "",
    employmentStatus: formData.get("employmentStatus") ?? "",
  });
  if (!parsed.success) return { errors: fieldErrors<TeacherProfileField>(parsed.error) };
  const data = parsed.data;
  if (data.nuptk && (await prisma.teacher.findFirst({ where: { nuptk: data.nuptk, id: { not: id } }, select: { id: true } }))) {
    return { errors: { nuptk: "NUPTK ini sudah dipakai guru lain." } };
  }

  await prisma.teacher.update({
    where: { id },
    data: { nuptk: data.nuptk ?? null, position: data.position ?? null, employmentStatus: data.employmentStatus ?? null },
  });
  await writeAudit({ actorId: admin.id, actorRole: "ADMIN", action: "teacher.update", entityType: "Teacher", entityId: id, summary: `Mengubah data guru ${teacher.user.name}` });
  refresh();
  return { saved: true, message: "Data guru tersimpan." };
}
