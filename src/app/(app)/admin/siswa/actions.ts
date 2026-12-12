"use server";

import { refresh } from "next/cache";
import { parseDay } from "@/lib/admin/periods";
import { studentProfileSchema, type StudentProfileField } from "@/lib/admin/profiles";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { STUDENT_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

export type ProfileState = { errors?: Partial<Record<StudentProfileField, string>>; message?: string; saved?: boolean } | undefined;
export type StatusState = { error?: string; message?: string } | undefined;

const STATUSES = ["AKTIF", "LULUS", "PINDAH", "KELUAR"] as const;

export async function updateStudentProfile(_: ProfileState, formData: FormData): Promise<ProfileState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const student = await prisma.student.findUnique({ where: { id }, select: { id: true, user: { select: { name: true } } } });
  if (!student) return { message: "Siswa tidak ditemukan." };

  const parsed = studentProfileSchema.safeParse(
    Object.fromEntries(["nisn", "birthPlace", "birthDate", "address", "guardianName", "guardianPhone", "entryYear"].map((k) => [k, formData.get(k) ?? ""])),
  );
  if (!parsed.success) return { errors: fieldErrors<StudentProfileField>(parsed.error) };
  const data = parsed.data;
  if (data.nisn && (await prisma.student.findFirst({ where: { nisn: data.nisn, id: { not: id } }, select: { id: true } }))) {
    return { errors: { nisn: "NISN ini sudah dipakai siswa lain." } };
  }

  await prisma.student.update({
    where: { id },
    data: {
      nisn: data.nisn ?? null,
      birthPlace: data.birthPlace ?? null,
      birthDate: data.birthDate ? parseDay(data.birthDate) : null,
      address: data.address ?? null,
      guardianName: data.guardianName ?? null,
      guardianPhone: data.guardianPhone ?? null,
      entryYear: data.entryYear ?? null,
    },
  });
  await writeAudit({ actorId: admin.id, actorRole: "ADMIN", action: "student.update", entityType: "Student", entityId: id, summary: `Mengubah biodata ${student.user.name}` });
  refresh();
  return { saved: true, message: "Biodata tersimpan." };
}

export async function updateStudentStatus(_: StatusState, formData: FormData): Promise<StatusState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as (typeof STATUSES)[number];
  if (!STATUSES.includes(status)) return { error: "Pilih status." };
  const student = await prisma.student.findUnique({ where: { id }, select: { id: true, status: true, user: { select: { name: true } } } });
  if (!student) return { error: "Siswa tidak ditemukan." };
  if (student.status === status) return { message: "Status tidak berubah." };

  await prisma.student.update({ where: { id }, data: { status } });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "student.status_change",
    entityType: "Student",
    entityId: id,
    summary: `Mengubah status ${student.user.name} dari ${STUDENT_STATUS[student.status].label} menjadi ${STUDENT_STATUS[status].label}`,
  });
  refresh();
  return { message: `Status ${student.user.name} sekarang ${STUDENT_STATUS[status].label}.` };
}
