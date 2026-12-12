"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { GRADE_LABEL } from "@/lib/admin/class-groups";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

export type StructureState = { errors?: Partial<Record<"subjectId" | "weeklyHours" | "passingScore", string>>; error?: string; message?: string } | undefined;

const numbers = z.object({
  weeklyHours: z.coerce.number().int("JP harus bilangan bulat.").min(1, "Minimal 1 JP.").max(12, "Maksimal 12 JP per pekan."),
  passingScore: z.coerce.number().int("KKTP harus bilangan bulat.").min(50, "KKTP minimal 50.").max(100, "KKTP maksimal 100."),
});

/** KKTP ikut diterapkan ke kelas yang sedang atau akan berjalan, supaya struktur dan kelas tidak berbeda */
async function syncPassingScore(item: { subjectId: string; gradeLevel: number; majorId: string | null }, passingScore: number) {
  return prisma.course.updateMany({
    where: {
      subjectId: item.subjectId,
      semester: { status: { in: ["ACTIVE", "PLANNED"] } },
      classGroup: { gradeLevel: item.gradeLevel, ...(item.majorId ? { majorId: item.majorId } : {}) },
    },
    data: { passingScore },
  });
}

export async function addStructureItem(_: StructureState, formData: FormData): Promise<StructureState> {
  const user = await requireRole("KURIKULUM");
  const curriculumId = String(formData.get("curriculumId") ?? "");
  const gradeLevel = Number(formData.get("gradeLevel"));
  const majorId = String(formData.get("majorId") ?? "") || null;
  const subjectId = String(formData.get("subjectId") ?? "");
  const parsed = numbers.safeParse({ weeklyHours: formData.get("weeklyHours"), passingScore: formData.get("passingScore") });
  if (!parsed.success) return { errors: fieldErrors<"weeklyHours" | "passingScore">(parsed.error) };
  if (!subjectId) return { errors: { subjectId: "Pilih mapel." } };

  const [curriculum, subject, major, existing] = await Promise.all([
    prisma.curriculum.findUnique({ where: { id: curriculumId }, select: { id: true, name: true } }),
    prisma.subject.findFirst({ where: { id: subjectId, isActive: true }, select: { id: true, name: true } }),
    majorId ? prisma.major.findUnique({ where: { id: majorId }, select: { code: true } }) : null,
    prisma.curriculumSubject.findMany({ where: { curriculumId, subjectId, gradeLevel }, select: { majorId: true } }),
  ]);
  if (!curriculum || !subject || !GRADE_LABEL[gradeLevel] || (majorId && !major)) return { error: "Data tidak lengkap, muat ulang halaman lalu coba lagi." };
  if (existing.some((e) => e.majorId === null)) return { errors: { subjectId: `${subject.name} sudah berlaku untuk semua jurusan di kelas ${GRADE_LABEL[gradeLevel]}.` } };
  if (existing.some((e) => e.majorId === majorId)) return { errors: { subjectId: `${subject.name} sudah ada di struktur ini.` } };
  if (!majorId && existing.length > 0) return { errors: { subjectId: `${subject.name} sudah diatur per jurusan. Hapus yang per jurusan dulu kalau ingin berlaku untuk semua.` } };

  await prisma.curriculumSubject.create({ data: { curriculumId, subjectId, gradeLevel, majorId, ...parsed.data } });
  const where = `kelas ${GRADE_LABEL[gradeLevel]} ${major?.code ?? "semua jurusan"}`;
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: "curriculum.add_subject",
    entityType: "Curriculum",
    entityId: curriculum.id,
    summary: `Menambahkan ${subject.name} ke ${where} (${parsed.data.weeklyHours} JP, KKTP ${parsed.data.passingScore})`,
  });
  refresh();
  return { message: `${subject.name} masuk struktur ${where}.` };
}

export async function updateStructureItem(_: StructureState, formData: FormData): Promise<StructureState> {
  const user = await requireRole("KURIKULUM");
  const id = String(formData.get("id") ?? "");
  const parsed = numbers.safeParse({ weeklyHours: formData.get("weeklyHours"), passingScore: formData.get("passingScore") });
  if (!parsed.success) return { errors: fieldErrors<"weeklyHours" | "passingScore">(parsed.error) };
  const item = await prisma.curriculumSubject.findUnique({
    where: { id },
    select: { id: true, curriculumId: true, subjectId: true, gradeLevel: true, majorId: true, passingScore: true, subject: { select: { name: true } } },
  });
  if (!item) return { error: "Data struktur tidak ditemukan." };

  await prisma.curriculumSubject.update({ where: { id }, data: parsed.data });
  const synced = item.passingScore !== parsed.data.passingScore ? await syncPassingScore(item, parsed.data.passingScore) : { count: 0 };
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: "curriculum.update_subject",
    entityType: "Curriculum",
    entityId: item.curriculumId,
    summary: `Mengubah ${item.subject.name} kelas ${GRADE_LABEL[item.gradeLevel]} menjadi ${parsed.data.weeklyHours} JP, KKTP ${parsed.data.passingScore}`,
    metadata: { coursesUpdated: synced.count },
  });
  refresh();
  return { message: synced.count ? `Tersimpan. KKTP ${synced.count} kelas ikut diperbarui.` : "Tersimpan." };
}

export async function removeStructureItem(_: StructureState, formData: FormData): Promise<StructureState> {
  const user = await requireRole("KURIKULUM");
  const id = String(formData.get("id") ?? "");
  const item = await prisma.curriculumSubject.findUnique({
    where: { id },
    select: { id: true, curriculumId: true, gradeLevel: true, subject: { select: { name: true } }, major: { select: { code: true } } },
  });
  if (!item) return { error: "Data struktur tidak ditemukan." };

  await prisma.curriculumSubject.delete({ where: { id } });
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: "curriculum.remove_subject",
    entityType: "Curriculum",
    entityId: item.curriculumId,
    summary: `Menghapus ${item.subject.name} dari kelas ${GRADE_LABEL[item.gradeLevel]} ${item.major?.code ?? "semua jurusan"}`,
  });
  refresh();
  return {};
}

export type PolicyState = { error?: string; message?: string } | undefined;

const WEIGHT_KEYS = ["assignmentWeight", "quizWeight", "midtermWeight", "finalWeight"] as const;

export async function saveGradingPolicy(_: PolicyState, formData: FormData): Promise<PolicyState> {
  const user = await requireRole("KURIKULUM");
  const year = await prisma.academicYear.findFirst({ where: { id: String(formData.get("academicYearId") ?? ""), status: { not: "ARCHIVED" } }, select: { id: true, name: true } });
  if (!year) return { error: "Tahun ajaran tidak ditemukan atau sudah diarsipkan." };
  const weights = Object.fromEntries(WEIGHT_KEYS.map((k) => [k, Number(formData.get(k))])) as Record<(typeof WEIGHT_KEYS)[number], number>;
  if (WEIGHT_KEYS.some((k) => !Number.isInteger(weights[k]) || weights[k] < 0 || weights[k] > 100)) return { error: "Setiap bobot berupa bilangan bulat 0 sampai 100." };
  const total = WEIGHT_KEYS.reduce((sum, k) => sum + weights[k], 0);
  if (total !== 100) return { error: `Jumlah bobot harus 100, sekarang ${total}.` };

  const before = await prisma.gradingPolicy.findUnique({ where: { academicYearId: year.id }, select: { assignmentWeight: true, quizWeight: true, midtermWeight: true, finalWeight: true } });
  await prisma.gradingPolicy.upsert({
    where: { academicYearId: year.id },
    create: { academicYearId: year.id, ...weights, updatedById: user.id },
    update: { ...weights, updatedById: user.id },
  });
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: "grading.policy",
    entityType: "GradingPolicy",
    entityId: year.id,
    summary: `Mengubah bobot nilai akhir ${year.name}: tugas ${weights.assignmentWeight}, kuis ${weights.quizWeight}, STS ${weights.midtermWeight}, SAS ${weights.finalWeight}`,
    metadata: { before, after: weights },
  });
  refresh();
  return { message: "Bobot tersimpan. Hitungan nilai di semua kelas langsung memakai bobot ini." };
}
