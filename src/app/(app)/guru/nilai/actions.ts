"use server";

import { refresh } from "next/cache";
import { writeAudit } from "@/lib/audit";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { describe, predicate } from "@/lib/grade-scale";
import { prisma } from "@/lib/prisma";
import { formatDecimal } from "@/lib/utils";

export type FinalGradeState = { errors?: Record<string, string>; error?: string; message?: string } | undefined;

export async function saveFinalGrades(_: FinalGradeState, formData: FormData): Promise<FinalGradeState> {
  const user = await requireTeacher();
  const course = await getTeacherCourse(String(formData.get("courseId") ?? ""), user.teacherId);
  if (!course || course.semester.status === "ARCHIVED") return { error: "Kelas tidak ditemukan atau semesternya sudah diarsipkan." };
  const finalize = formData.get("intent") === "final";

  const [enrollments, existing] = await Promise.all([
    prisma.classEnrollment.findMany({
      where: { classGroupId: course.classGroupId, academicYearId: course.classGroup.academicYearId },
      select: { student: { select: { id: true, userId: true, user: { select: { name: true } } } } },
    }),
    prisma.finalGrade.findMany({ where: { courseId: course.id }, select: { studentId: true, score: true, status: true, description: true } }),
  ]);
  const before = new Map(existing.map((g) => [g.studentId, g]));
  const errors: Record<string, string> = {};
  const rows: { studentId: string; userId: string; name: string; score: number; description: string | null }[] = [];
  for (const { student } of enrollments) {
    const raw = String(formData.get(`score:${student.id}`) ?? "").trim();
    if (raw === "") {
      if (finalize) errors[student.id] = "Isi nilai akhir.";
      continue;
    }
    const score = Number(raw);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      errors[student.id] = "Nilai antara 0 dan 100.";
      continue;
    }
    const description = String(formData.get(`desc:${student.id}`) ?? "").trim().slice(0, 500) || null;
    rows.push({ studentId: student.id, userId: student.userId, name: student.user.name, score: Math.round(score * 10) / 10, description });
  }
  if (Object.keys(errors).length) return { errors, error: finalize ? "Semua siswa harus punya nilai akhir sebelum difinalisasi." : undefined };
  if (rows.length === 0) return { error: "Belum ada nilai yang diisi." };

  const now = new Date();
  const wasFinal = existing.some((g) => g.status === "FINALIZED");
  const status = finalize || wasFinal ? ("FINALIZED" as const) : ("DRAFT" as const);
  await prisma.$transaction(
    rows.map((row) => {
      const data = {
        score: row.score,
        predicate: predicate(row.score, course.passingScore),
        description: describe(row.score, course.passingScore, row.description),
        status,
        ...(status === "FINALIZED" ? { finalizedAt: now, finalizedById: user.id } : {}),
      };
      return prisma.finalGrade.upsert({
        where: { courseId_studentId: { courseId: course.id, studentId: row.studentId } },
        create: { courseId: course.id, studentId: row.studentId, ...data },
        update: data,
      });
    }),
  );

  const label = `${course.subject.name} ${course.classGroup.name}`;
  if (status === "FINALIZED") {
    const changed = rows.filter((r) => before.get(r.studentId)?.status === "FINALIZED" && before.get(r.studentId)!.score !== r.score);
    const fresh = rows.filter((r) => before.get(r.studentId)?.status !== "FINALIZED");
    if (fresh.length) {
      await writeAudit({ actorId: user.id, actorRole: "GURU", action: "grade.final", entityType: "Course", entityId: course.id, summary: `Memfinalisasi nilai akhir ${label} untuk ${fresh.length} siswa` });
      await prisma.notification.createMany({
        data: fresh.map((r) => ({ userId: r.userId, type: "GRADE" as const, title: `Nilai akhir ${course.subject.name} sudah keluar`, body: `Nilaimu ${formatDecimal(r.score)}`, link: "/siswa/nilai" })),
      });
    }
    if (changed.length) {
      await writeAudit({
        actorId: user.id,
        actorRole: "GURU",
        action: "grade.final.change",
        entityType: "Course",
        entityId: course.id,
        summary: `Mengubah nilai akhir ${changed.length} siswa di ${label}`,
        metadata: { changes: changed.map((r) => ({ student: r.name, before: before.get(r.studentId)!.score, after: r.score })) },
      });
      await prisma.notification.createMany({
        data: changed.map((r) => ({ userId: r.userId, type: "GRADE" as const, title: `Nilai akhir ${course.subject.name} diperbarui`, body: `Nilaimu sekarang ${formatDecimal(r.score)}`, link: "/siswa/nilai" })),
      });
    }
  }
  refresh();
  return { message: status === "FINALIZED" ? (wasFinal ? "Perubahan nilai akhir tersimpan dan siswa diberi tahu." : "Nilai akhir difinalisasi. Siswa sudah bisa melihatnya.") : "Draf nilai akhir tersimpan. Siswa belum bisa melihatnya." };
}
