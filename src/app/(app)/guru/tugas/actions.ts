"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { formatDateTime, parseWibDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { pickFiles, removeStoredFiles, storeUploads, validateUploads } from "@/lib/storage/uploads";
import { formatDecimal } from "@/lib/utils";
import { fieldErrors, optionalText } from "@/lib/validation";

type AssignmentField = "sectionId" | "title" | "instructions" | "submissionType" | "dueAt" | "files";
export type AssignmentState = { errors?: Partial<Record<AssignmentField, string>>; error?: string } | undefined;
export type GradeState = { errors?: { score?: string; feedback?: string }; error?: string; message?: string } | undefined;

const assignmentSchema = z.object({
  sectionId: optionalText(z.string()),
  title: z.string().trim().min(3, "Judul minimal 3 huruf.").max(160, "Judul terlalu panjang."),
  instructions: z.string().trim().min(10, "Tulis petunjuk pengerjaan minimal 10 huruf.").max(10_000, "Petunjuk terlalu panjang."),
  submissionType: z.enum(["FILE", "TEXT", "FILE_OR_TEXT"], "Pilih cara pengumpulan."),
  dueAt: z.string().min(1, "Tentukan tenggat."),
});

async function ownAssignment(assignmentId: string, teacherId: string) {
  const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId }, select: { id: true, courseId: true, title: true, status: true, publishedAt: true } });
  if (!assignment) return null;
  const course = await getTeacherCourse(assignment.courseId, teacherId);
  return course && course.semester.status !== "ARCHIVED" ? { assignment, course } : null;
}

export async function saveAssignment(_: AssignmentState, formData: FormData): Promise<AssignmentState> {
  const user = await requireTeacher();
  const assignmentId = String(formData.get("assignmentId") ?? "");
  const owned = assignmentId ? await ownAssignment(assignmentId, user.teacherId) : null;
  if (assignmentId && !owned) return { error: "Tugas tidak ditemukan." };
  const course = owned?.course ?? (await getTeacherCourse(String(formData.get("courseId") ?? ""), user.teacherId));
  if (!course || course.semester.status === "ARCHIVED") return { error: "Kelas tidak ditemukan atau sudah diarsipkan." };

  const parsed = assignmentSchema.safeParse(
    Object.fromEntries(["sectionId", "title", "instructions", "submissionType", "dueAt"].map((k) => [k, formData.get(k) ?? ""])),
  );
  if (!parsed.success) return { errors: fieldErrors<AssignmentField>(parsed.error) };
  const data = parsed.data;
  const dueAt = parseWibDateTime(data.dueAt);
  if (!dueAt) return { errors: { dueAt: "Tanggal dan jam tenggat belum lengkap." } };
  const publish = formData.get("intent") === "publish";
  if (publish && !owned?.assignment.publishedAt && dueAt < new Date()) return { errors: { dueAt: "Tenggat sudah lewat. Pilih waktu yang akan datang." } };
  if (data.sectionId && !(await prisma.courseSection.findFirst({ where: { id: data.sectionId, courseId: course.id }, select: { id: true } }))) {
    return { errors: { sectionId: "Bab tidak ditemukan." } };
  }

  const files = pickFiles(formData, "files");
  const uploadError = await validateUploads(files);
  if (uploadError) return { errors: { files: uploadError } };

  const values = {
    sectionId: data.sectionId ?? null,
    title: data.title,
    instructions: data.instructions,
    submissionType: data.submissionType,
    dueAt,
    allowLateSubmission: formData.get("allowLateSubmission") === "on",
    status: publish ? ("PUBLISHED" as const) : ("DRAFT" as const),
    publishedAt: publish ? (owned?.assignment.publishedAt ?? new Date()) : (owned?.assignment.publishedAt ?? null),
  };
  const id = owned
    ? (await prisma.assignment.update({ where: { id: owned.assignment.id }, data: values, select: { id: true } })).id
    : (await prisma.assignment.create({ data: { ...values, courseId: course.id, createdById: user.id }, select: { id: true } })).id;

  try {
    if (files.length) await storeUploads(files, user.id, { assignmentId: id });
  } catch (error) {
    if (!owned) await prisma.assignment.delete({ where: { id } });
    return { errors: { files: error instanceof Error ? error.message : "File gagal disimpan." } };
  }
  const removeIds = formData.getAll("removeFileIds").map(String);
  if (removeIds.length) await removeStoredFiles({ id: { in: removeIds }, assignmentId: id });

  if (publish && !owned?.assignment.publishedAt) {
    const students = await prisma.classEnrollment.findMany({
      where: { classGroupId: course.classGroupId, academicYearId: course.classGroup.academicYearId, student: { status: "AKTIF" } },
      select: { student: { select: { userId: true } } },
    });
    await prisma.notification.createMany({
      data: students.map((s) => ({
        userId: s.student.userId,
        type: "ASSIGNMENT" as const,
        title: `Tugas baru: ${data.title}`,
        body: `${course.subject.name}, tenggat ${formatDateTime(dueAt)}`,
        link: `/siswa/tugas/${id}`,
      })),
    });
  }
  redirect(`/guru/tugas/${id}?disimpan=${publish ? "terbit" : "draf"}`);
}

export async function deleteAssignment(_: GradeState, formData: FormData): Promise<GradeState> {
  const user = await requireTeacher();
  const owned = await ownAssignment(String(formData.get("assignmentId") ?? ""), user.teacherId);
  if (!owned) return { error: "Tugas tidak ditemukan." };
  if (await prisma.submission.count({ where: { assignmentId: owned.assignment.id } })) {
    return { error: "Tugas yang sudah dikumpulkan siswa tidak bisa dihapus. Ubah tenggatnya saja kalau perlu." };
  }
  await removeStoredFiles({ assignmentId: owned.assignment.id });
  await prisma.assignment.delete({ where: { id: owned.assignment.id } });
  await writeAudit({
    actorId: user.id,
    actorRole: "GURU",
    action: "assignment.delete",
    entityType: "Assignment",
    entityId: owned.assignment.id,
    summary: `Menghapus tugas "${owned.assignment.title}" dari ${owned.course.subject.name} ${owned.course.classGroup.name}`,
  });
  redirect(`/guru/kelas/${owned.course.id}?tab=tugas`);
}

const gradeSchema = z.object({
  score: z.coerce.number("Isi nilai dengan angka.").min(0, "Nilai minimal 0.").max(100, "Nilai maksimal 100."),
  feedback: optionalText(z.string().trim().max(2000, "Komentar maksimal 2000 karakter.")),
});

export async function gradeSubmission(_: GradeState, formData: FormData): Promise<GradeState> {
  const user = await requireTeacher();
  const submission = await prisma.submission.findUnique({
    where: { id: String(formData.get("submissionId") ?? "") },
    select: { id: true, assignmentId: true, score: true, status: true, student: { select: { userId: true, user: { select: { name: true } } } } },
  });
  if (!submission) return { error: "Pengumpulan tidak ditemukan." };
  const owned = await ownAssignment(submission.assignmentId, user.teacherId);
  if (!owned) return { error: "Tugas ini bukan dari kelas yang kamu ampu." };
  const revision = formData.get("intent") === "revision";
  const studentName = submission.student.user.name;

  if (revision) {
    const feedback = String(formData.get("feedback") ?? "").trim();
    if (feedback.length < 5) return { errors: { feedback: "Tulis bagian yang perlu diperbaiki supaya siswa tahu." } };
    await prisma.submission.update({
      where: { id: submission.id },
      data: { status: "REVISION_REQUESTED", feedback, score: null, gradedAt: new Date(), gradedById: user.id },
    });
    await writeAudit({
      actorId: user.id,
      actorRole: "GURU",
      action: "submission.revision",
      entityType: "Submission",
      entityId: submission.id,
      summary: `Meminta revisi tugas "${owned.assignment.title}" dari ${studentName}`,
      metadata: { previousScore: submission.score },
    });
    await prisma.notification.create({
      data: { userId: submission.student.userId, type: "GRADE", title: `Perlu revisi: ${owned.assignment.title}`, body: feedback.slice(0, 140), link: `/siswa/tugas/${owned.assignment.id}` },
    });
    refresh();
    return { message: `Permintaan revisi dikirim ke ${studentName}.` };
  }

  const parsed = gradeSchema.safeParse({ score: formData.get("score"), feedback: formData.get("feedback") ?? "" });
  if (!parsed.success) return { errors: fieldErrors<"score" | "feedback">(parsed.error) };
  const score = Math.round(parsed.data.score * 10) / 10;
  await prisma.submission.update({
    where: { id: submission.id },
    data: { status: "GRADED", score, feedback: parsed.data.feedback ?? null, gradedAt: new Date(), gradedById: user.id },
  });
  const changed = submission.score !== null && submission.score !== score;
  await writeAudit({
    actorId: user.id,
    actorRole: "GURU",
    action: changed ? "grade.change" : "grade.set",
    entityType: "Submission",
    entityId: submission.id,
    summary: changed
      ? `Mengubah nilai ${studentName} untuk "${owned.assignment.title}" dari ${formatDecimal(submission.score!)} menjadi ${formatDecimal(score)}`
      : `Memberi nilai ${formatDecimal(score)} untuk ${studentName} pada "${owned.assignment.title}"`,
    metadata: { before: submission.score, after: score },
  });
  await prisma.notification.create({
    data: { userId: submission.student.userId, type: "GRADE", title: `Nilai terbit: ${owned.assignment.title}`, body: `Nilaimu ${formatDecimal(score)}`, link: `/siswa/tugas/${owned.assignment.id}` },
  });
  refresh();
  return { message: `Nilai ${studentName} tersimpan.` };
}
