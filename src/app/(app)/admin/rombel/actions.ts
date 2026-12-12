"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { classGroupSchema, type ClassGroupField } from "@/lib/admin/class-groups";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

export type ClassGroupFormState = { errors?: Partial<Record<ClassGroupField, string>>; message?: string; saved?: boolean } | undefined;
export type MemberActionState = { error?: string; message?: string } | undefined;

const readForm = (formData: FormData) =>
  classGroupSchema.safeParse({
    name: formData.get("name") ?? "",
    gradeLevel: formData.get("gradeLevel") ?? "",
    majorId: formData.get("majorId") ?? "",
    room: formData.get("room") ?? "",
    homeroomTeacherId: formData.get("homeroomTeacherId") ?? "",
  });

/** Nama unik per tahun, dan satu guru hanya jadi wali di satu rombel per tahun */
async function conflictErrors(academicYearId: string, data: { name: string; homeroomTeacherId?: string }, exceptId?: string) {
  const [sameName, sameHomeroom] = await Promise.all([
    prisma.classGroup.findFirst({ where: { academicYearId, name: data.name, id: { not: exceptId } }, select: { id: true } }),
    data.homeroomTeacherId
      ? prisma.classGroup.findFirst({
          where: { academicYearId, homeroomTeacherId: data.homeroomTeacherId, id: { not: exceptId } },
          select: { name: true },
        })
      : null,
  ]);
  const errors: Partial<Record<ClassGroupField, string>> = {};
  if (sameName) errors.name = "Nama rombel ini sudah dipakai di tahun ajaran yang sama.";
  if (sameHomeroom) errors.homeroomTeacherId = `Guru ini sudah jadi wali kelas ${sameHomeroom.name}.`;
  return Object.keys(errors).length ? errors : null;
}

async function editableYear(academicYearId: string) {
  const year = await prisma.academicYear.findUnique({ where: { id: academicYearId }, select: { id: true, name: true, status: true } });
  return year && year.status !== "ARCHIVED" ? year : null;
}

export async function createClassGroup(_: ClassGroupFormState, formData: FormData): Promise<ClassGroupFormState> {
  const admin = await requireRole("ADMIN");
  const year = await editableYear(String(formData.get("academicYearId") ?? ""));
  if (!year) return { message: "Tahun ajaran tidak ditemukan atau sudah diarsipkan." };
  const parsed = readForm(formData);
  if (!parsed.success) return { errors: fieldErrors<ClassGroupField>(parsed.error) };
  const data = parsed.data;
  const conflicts = await conflictErrors(year.id, data);
  if (conflicts) return { errors: conflicts };

  const group = await prisma.classGroup.create({
    data: {
      academicYearId: year.id,
      name: data.name,
      gradeLevel: data.gradeLevel,
      majorId: data.majorId ?? null,
      room: data.room ?? null,
      homeroomTeacherId: data.homeroomTeacherId ?? null,
    },
    select: { id: true },
  });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "class_group.create",
    entityType: "ClassGroup",
    entityId: group.id,
    summary: `Membuat rombel ${data.name} (${year.name})`,
  });
  redirect(`/admin/rombel/${group.id}?baru=1`);
}

export async function updateClassGroup(_: ClassGroupFormState, formData: FormData): Promise<ClassGroupFormState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const group = await prisma.classGroup.findUnique({ where: { id }, select: { id: true, academicYearId: true } });
  if (!group || !(await editableYear(group.academicYearId))) return { message: "Rombel tidak ditemukan atau tahun ajarannya sudah diarsipkan." };
  const parsed = readForm(formData);
  if (!parsed.success) return { errors: fieldErrors<ClassGroupField>(parsed.error) };
  const data = parsed.data;
  const conflicts = await conflictErrors(group.academicYearId, data, id);
  if (conflicts) return { errors: conflicts };

  await prisma.classGroup.update({
    where: { id },
    data: {
      name: data.name,
      gradeLevel: data.gradeLevel,
      majorId: data.majorId ?? null,
      room: data.room ?? null,
      homeroomTeacherId: data.homeroomTeacherId ?? null,
    },
  });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "class_group.update",
    entityType: "ClassGroup",
    entityId: id,
    summary: `Mengubah data rombel ${data.name}`,
  });
  refresh();
  return { saved: true, message: "Perubahan tersimpan." };
}

export async function deleteClassGroup(_: MemberActionState, formData: FormData): Promise<MemberActionState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const group = await prisma.classGroup.findUnique({
    where: { id },
    select: { id: true, name: true, academicYearId: true, _count: { select: { enrollments: true, courses: true } } },
  });
  if (!group || !(await editableYear(group.academicYearId))) return { error: "Rombel tidak ditemukan atau tahun ajarannya sudah diarsipkan." };
  if (group._count.enrollments > 0) return { error: "Keluarkan semua siswa dulu sebelum menghapus rombel." };
  if (group._count.courses > 0) return { error: "Rombel ini sudah punya kelas mapel dari penugasan kurikulum, jadi tidak bisa dihapus." };

  await prisma.classGroup.delete({ where: { id } });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "class_group.delete",
    entityType: "ClassGroup",
    entityId: id,
    summary: `Menghapus rombel ${group.name}`,
  });
  redirect(`/admin/rombel?tahun=${group.academicYearId}`);
}

export async function addStudents(_: MemberActionState, formData: FormData): Promise<MemberActionState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const studentIds = [...new Set(formData.getAll("studentIds").map(String))].slice(0, 200);
  if (studentIds.length === 0) return { error: "Pilih minimal satu siswa." };
  const group = await prisma.classGroup.findUnique({ where: { id }, select: { id: true, name: true, academicYearId: true } });
  if (!group || !(await editableYear(group.academicYearId))) return { error: "Rombel tidak ditemukan atau tahun ajarannya sudah diarsipkan." };

  // Hanya siswa aktif yang belum punya rombel di tahun ini
  const eligible = await prisma.student.findMany({
    where: {
      id: { in: studentIds },
      status: "AKTIF",
      user: { isActive: true },
      enrollments: { none: { academicYearId: group.academicYearId } },
    },
    select: { id: true },
  });
  if (eligible.length === 0) return { error: "Siswa yang dipilih sudah punya rombel atau tidak aktif." };

  await prisma.classEnrollment.createMany({
    data: eligible.map((s) => ({ classGroupId: group.id, studentId: s.id, academicYearId: group.academicYearId })),
    skipDuplicates: true,
  });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "class_group.add_students",
    entityType: "ClassGroup",
    entityId: group.id,
    summary: `Menambahkan ${eligible.length} siswa ke rombel ${group.name}`,
    metadata: { studentIds: eligible.map((s) => s.id) },
  });
  refresh();
  const skipped = studentIds.length - eligible.length;
  return { message: `${eligible.length} siswa masuk ${group.name}.${skipped ? ` ${skipped} siswa dilewati karena sudah punya rombel.` : ""}` };
}

export async function changeEnrollment(_: MemberActionState, formData: FormData): Promise<MemberActionState> {
  const admin = await requireRole("ADMIN");
  const enrollmentId = String(formData.get("enrollmentId") ?? "");
  const target = String(formData.get("target") ?? "");
  const enrollment = await prisma.classEnrollment.findUnique({
    where: { id: enrollmentId },
    select: { id: true, academicYearId: true, classGroup: { select: { name: true } }, student: { select: { user: { select: { name: true } } } } },
  });
  if (!enrollment || !(await editableYear(enrollment.academicYearId))) return { error: "Data tidak ditemukan atau tahun ajarannya sudah diarsipkan." };
  const studentName = enrollment.student.user.name;

  if (target === "keluar") {
    await prisma.classEnrollment.delete({ where: { id: enrollmentId } });
    await writeAudit({
      actorId: admin.id,
      actorRole: "ADMIN",
      action: "class_group.remove_student",
      entityType: "ClassEnrollment",
      entityId: enrollmentId,
      summary: `Mengeluarkan ${studentName} dari rombel ${enrollment.classGroup.name}`,
    });
    refresh();
    return { message: `${studentName} dikeluarkan dari rombel.` };
  }

  const destination = await prisma.classGroup.findFirst({ where: { id: target, academicYearId: enrollment.academicYearId }, select: { id: true, name: true } });
  if (!destination) return { error: "Pilih rombel tujuan di tahun ajaran yang sama." };
  await prisma.classEnrollment.update({ where: { id: enrollmentId }, data: { classGroupId: destination.id } });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "class_group.move_student",
    entityType: "ClassEnrollment",
    entityId: enrollmentId,
    summary: `Memindahkan ${studentName} dari ${enrollment.classGroup.name} ke ${destination.name}`,
  });
  refresh();
  return { message: `${studentName} dipindahkan ke ${destination.name}.` };
}
