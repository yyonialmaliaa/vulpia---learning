"use server";

import { refresh } from "next/cache";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentCourse } from "@/lib/courses/access";
import { prisma } from "@/lib/prisma";
import { pickFiles, storeUploads, validateUploads } from "@/lib/storage/uploads";

export type SubmitState = { error?: string; errors?: { textAnswer?: string; files?: string }; message?: string } | undefined;

export async function submitAssignment(_: SubmitState, formData: FormData): Promise<SubmitState> {
  const user = await requireStudent();
  const assignment = await prisma.assignment.findFirst({
    where: { id: String(formData.get("assignmentId") ?? ""), status: "PUBLISHED" },
    select: { id: true, courseId: true, title: true, dueAt: true, allowLateSubmission: true, submissionType: true },
  });
  if (!assignment || !(await getStudentCourse(assignment.courseId, user.studentId))) return { error: "Tugas tidak ditemukan." };

  const existing = await prisma.submission.findUnique({
    where: { assignmentId_studentId: { assignmentId: assignment.id, studentId: user.studentId } },
    select: { id: true, status: true, isLate: true, _count: { select: { attempts: true } } },
  });
  if (existing?.status === "GRADED") return { error: "Tugas ini sudah dinilai. Minta guru membuka revisi kalau ingin mengumpulkan ulang." };

  const now = new Date();
  const revising = existing?.status === "REVISION_REQUESTED";
  // Revisi diminta guru, jadi status terlambat mengikuti pengumpulan sebelumnya
  const late = revising ? existing.isLate : now > assignment.dueAt;
  if (now > assignment.dueAt && !assignment.allowLateSubmission && !revising) {
    return { error: "Tenggat sudah lewat dan guru tidak menerima pengumpulan terlambat." };
  }

  const textAnswer = String(formData.get("textAnswer") ?? "").trim();
  const files = assignment.submissionType === "TEXT" ? [] : pickFiles(formData, "files");
  if (textAnswer.length > 20_000) return { errors: { textAnswer: "Jawaban terlalu panjang." } };
  if (assignment.submissionType === "TEXT" && textAnswer.length < 3) return { errors: { textAnswer: "Tulis jawabanmu dulu." } };
  if (assignment.submissionType === "FILE" && files.length === 0) return { errors: { files: "Pilih file yang mau dikumpulkan." } };
  if (assignment.submissionType === "FILE_OR_TEXT" && files.length === 0 && textAnswer.length < 3) {
    return { errors: { textAnswer: "Tulis jawaban atau unggah file." } };
  }
  const uploadError = await validateUploads(files);
  if (uploadError) return { errors: { files: uploadError } };

  const submission = existing
    ? await prisma.submission.update({
        where: { id: existing.id },
        data: { status: "SUBMITTED", submittedAt: now, isLate: late, score: null, gradedAt: null },
        select: { id: true },
      })
    : await prisma.submission.create({ data: { assignmentId: assignment.id, studentId: user.studentId, submittedAt: now, isLate: late }, select: { id: true } });
  const attempt = await prisma.submissionAttempt.create({
    data: { submissionId: submission.id, number: (existing?._count.attempts ?? 0) + 1, textAnswer: textAnswer || null, isLate: late, submittedAt: now },
    select: { id: true },
  });
  try {
    if (files.length) await storeUploads(files, user.id, { submissionAttemptId: attempt.id });
  } catch (error) {
    await prisma.submissionAttempt.delete({ where: { id: attempt.id } });
    if (!existing) await prisma.submission.delete({ where: { id: submission.id } });
    return { errors: { files: error instanceof Error ? error.message : "File gagal disimpan." } };
  }

  refresh();
  return { message: late ? "Tugas terkumpul, tapi tercatat terlambat." : "Tugas terkumpul. Kamu masih bisa mengumpulkan ulang sebelum tenggat." };
}
