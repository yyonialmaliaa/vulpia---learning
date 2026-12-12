"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ASSESSMENT_TYPE, releaseDate, resultsVisible } from "@/lib/assessments";
import { writeAudit } from "@/lib/audit";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { bankScope, getTeacherAssessment, gradeAttempt } from "@/lib/courses/assessments";
import { formatDateTime, parseWibDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { formatDecimal } from "@/lib/utils";
import { fieldErrors, optionalText } from "@/lib/validation";

type AssessmentField = "title" | "type" | "description" | "opensAt" | "closesAt" | "durationMinutes" | "maxAttempts" | "showResults";
export type AssessmentState = { errors?: Partial<Record<AssessmentField, string>>; error?: string; message?: string } | undefined;
export type EssayState = { errors?: Record<string, string>; error?: string; message?: string } | undefined;

const assessmentSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 huruf.").max(160, "Judul terlalu panjang."),
  type: z.enum(["QUIZ", "DAILY_TEST", "MIDTERM", "FINAL"], "Pilih jenis penilaian."),
  description: optionalText(z.string().trim().max(3000, "Petunjuk terlalu panjang.")),
  opensAt: z.string().min(1, "Tentukan waktu dibuka."),
  closesAt: z.string().min(1, "Tentukan waktu ditutup."),
  durationMinutes: z.coerce.number("Isi durasi dengan angka.").int("Durasi dalam menit bulat.").min(5, "Durasi minimal 5 menit.").max(300, "Durasi maksimal 300 menit."),
  maxAttempts: z.coerce.number().int().min(1, "Minimal 1 kali.").max(3, "Maksimal 3 kali."),
  showResults: z.enum(["IMMEDIATELY", "AFTER_CLOSE", "MANUAL"], "Pilih kapan hasil terlihat."),
});

/** Kuis milik guru ini di semester yang belum diarsipkan */
async function ownAssessment(assessmentId: string, teacherId: string) {
  const found = await getTeacherAssessment(assessmentId, teacherId);
  return found && found.course.semester.status !== "ARCHIVED" ? found : null;
}

async function activeStudents(course: { classGroupId: string; classGroup: { academicYearId: string } }) {
  const rows = await prisma.classEnrollment.findMany({
    where: { classGroupId: course.classGroupId, academicYearId: course.classGroup.academicYearId, student: { status: "AKTIF" } },
    select: { student: { select: { userId: true } } },
  });
  return rows.map((r) => r.student.userId);
}

export async function saveAssessment(_: AssessmentState, formData: FormData): Promise<AssessmentState> {
  const user = await requireTeacher();
  const assessmentId = String(formData.get("assessmentId") ?? "");
  const owned = assessmentId ? await ownAssessment(assessmentId, user.teacherId) : null;
  if (assessmentId && !owned) return { error: "Kuis tidak ditemukan." };
  const course = owned?.course ?? (await getTeacherCourse(String(formData.get("courseId") ?? ""), user.teacherId));
  if (!course || course.semester.status === "ARCHIVED") return { error: "Kelas tidak ditemukan atau sudah diarsipkan." };

  const parsed = assessmentSchema.safeParse(
    Object.fromEntries(["title", "type", "description", "opensAt", "closesAt", "durationMinutes", "maxAttempts", "showResults"].map((k) => [k, formData.get(k) ?? ""])),
  );
  if (!parsed.success) return { errors: fieldErrors<AssessmentField>(parsed.error) };
  const data = parsed.data;
  const opensAt = parseWibDateTime(data.opensAt);
  const closesAt = parseWibDateTime(data.closesAt);
  if (!opensAt) return { errors: { opensAt: "Tanggal dan jam buka belum lengkap." } };
  if (!closesAt) return { errors: { closesAt: "Tanggal dan jam tutup belum lengkap." } };
  if (closesAt <= opensAt) return { errors: { closesAt: "Waktu tutup harus setelah waktu buka." } };
  const started = (owned?.assessment._count.attempts ?? 0) > 0;
  if (started && owned && opensAt.getTime() !== owned.assessment.opensAt.getTime()) {
    return { errors: { opensAt: "Siswa sudah mulai mengerjakan, waktu buka tidak bisa diubah." } };
  }

  // Ujian dari jadwal kurikulum: jenis dan waktunya mengikuti jadwal, bukan isian form
  const slotId = owned ? owned.assessment.examSlotId : String(formData.get("examSlotId") ?? "") || null;
  const slot = slotId
    ? await prisma.examSlot.findFirst({
        where: { id: slotId, courseId: course.id },
        select: { id: true, startsAt: true, endsAt: true, examPeriod: { select: { type: true } }, assessment: { select: { id: true } } },
      })
    : null;
  if (slotId && !slot) return { error: "Jadwal ujian tidak ditemukan untuk kelas ini." };
  if (slot?.assessment && slot.assessment.id !== owned?.assessment.id) return { error: "Soal untuk jadwal ujian ini sudah dibuat. Buka dari daftar kuis." };
  const slotMinutes = slot ? Math.round((slot.endsAt.getTime() - slot.startsAt.getTime()) / 60_000) : null;

  const values = {
    title: data.title,
    type: slot ? slot.examPeriod.type : data.type,
    description: data.description ?? null,
    opensAt: slot ? slot.startsAt : opensAt,
    closesAt: slot ? slot.endsAt : closesAt,
    durationMinutes: slotMinutes ? Math.min(data.durationMinutes, slotMinutes) : data.durationMinutes,
    maxAttempts: data.maxAttempts,
    showResults: data.showResults,
    resultsReleasedAt: releaseDate(data.showResults, slot ? slot.endsAt : closesAt, owned?.assessment),
    shuffleQuestions: formData.get("shuffleQuestions") === "on",
    shuffleOptions: formData.get("shuffleOptions") === "on",
  };
  if (owned) {
    await prisma.assessment.update({ where: { id: owned.assessment.id }, data: values });
    redirect(`/guru/ujian/${owned.assessment.id}?disimpan=ubah`);
  }
  const created = await prisma.assessment.create({ data: { ...values, courseId: course.id, createdById: user.id, status: "DRAFT", examSlotId: slot?.id ?? null }, select: { id: true } });
  redirect(`/guru/ujian/${created.id}?disimpan=baru`);
}

export async function addQuestions(_: AssessmentState, formData: FormData): Promise<AssessmentState> {
  const user = await requireTeacher();
  const owned = await ownAssessment(String(formData.get("assessmentId") ?? ""), user.teacherId);
  if (!owned) return { error: "Kuis tidak ditemukan." };
  if (owned.assessment._count.attempts > 0) return { error: "Siswa sudah mulai mengerjakan, daftar soal tidak bisa diubah lagi." };
  const ids = [...new Set(formData.getAll("questionIds").map(String))];
  if (ids.length === 0) return { error: "Pilih minimal satu soal." };

  const questions = await prisma.question.findMany({
    where: { AND: [{ id: { in: ids } }, bankScope(user.teacherId, [owned.course.subject.id]), { assessmentQuestions: { none: { assessmentId: owned.assessment.id } } }] },
    select: { id: true, defaultPoints: true },
  });
  if (questions.length === 0) return { error: "Soal yang dipilih tidak tersedia untuk kuis ini." };
  const last = await prisma.assessmentQuestion.aggregate({ where: { assessmentId: owned.assessment.id }, _max: { order: true } });
  const start = (last._max.order ?? -1) + 1;
  const byId = new Map(questions.map((q) => [q.id, q]));
  const ordered = ids.filter((id) => byId.has(id)).map((id) => byId.get(id)!);
  await prisma.assessmentQuestion.createMany({
    data: ordered.map((q, i) => ({ assessmentId: owned.assessment.id, questionId: q.id, order: start + i, points: q.defaultPoints })),
  });
  redirect(`/guru/ujian/${owned.assessment.id}?ditambah=${ordered.length}`);
}

/** Simpan poin semua soal sekaligus, lalu jalankan perintah tombol yang ditekan: naik, turun, atau keluarkan */
export async function updateAssessmentQuestions(_: AssessmentState, formData: FormData): Promise<AssessmentState> {
  const user = await requireTeacher();
  const owned = await ownAssessment(String(formData.get("assessmentId") ?? ""), user.teacherId);
  if (!owned) return { error: "Kuis tidak ditemukan." };
  if (owned.assessment._count.attempts > 0) return { error: "Siswa sudah mulai mengerjakan, daftar soal tidak bisa diubah lagi." };

  const items = await prisma.assessmentQuestion.findMany({ where: { assessmentId: owned.assessment.id }, orderBy: { order: "asc" }, select: { id: true, points: true } });
  const points = new Map<string, number>();
  for (const item of items) {
    const raw = formData.get(`points:${item.id}`);
    if (raw === null) continue;
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0 || value > 100) return { error: "Poin tiap soal harus antara 1 dan 100." };
    points.set(item.id, Math.round(value * 10) / 10);
  }

  const [command, targetId] = String(formData.get("intent") ?? "save").split(":");
  let order = items.map((i) => i.id);
  const index = order.indexOf(targetId);
  if (command === "remove" && index >= 0) order = order.filter((id) => id !== targetId);
  if (command === "up" && index > 0) [order[index - 1], order[index]] = [order[index], order[index - 1]];
  if (command === "down" && index >= 0 && index < order.length - 1) [order[index + 1], order[index]] = [order[index], order[index + 1]];

  await prisma.$transaction([
    ...(command === "remove" && index >= 0 ? [prisma.assessmentQuestion.delete({ where: { id: targetId } })] : []),
    ...order.map((id, i) => prisma.assessmentQuestion.update({ where: { id }, data: { order: i, ...(points.has(id) ? { points: points.get(id) } : {}) } })),
  ]);
  refresh();
  return { message: command === "remove" ? "Soal dikeluarkan dari kuis." : command === "save" ? "Poin soal tersimpan." : undefined };
}

export async function publishAssessment(_: AssessmentState, formData: FormData): Promise<AssessmentState> {
  const user = await requireTeacher();
  const owned = await ownAssessment(String(formData.get("assessmentId") ?? ""), user.teacherId);
  if (!owned) return { error: "Kuis tidak ditemukan." };
  const { assessment, course } = owned;
  if (assessment.status === "PUBLISHED") return { error: "Kuis ini sudah terbit." };
  if (assessment._count.questions === 0) return { error: "Tambahkan minimal satu soal sebelum menerbitkan." };
  if (assessment.closesAt <= new Date()) return { error: "Waktu tutup sudah lewat. Ubah jadwal kuis dulu." };

  await prisma.assessment.update({ where: { id: assessment.id }, data: { status: "PUBLISHED" } });
  const label = ASSESSMENT_TYPE[assessment.type].label;
  const userIds = await activeStudents(course);
  await prisma.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      type: "EXAM" as const,
      title: `${label} baru: ${assessment.title}`,
      body: `${course.subject.name}, dibuka ${formatDateTime(assessment.opensAt)}, durasi ${assessment.durationMinutes} menit`,
      link: `/siswa/ujian/${assessment.id}`,
    })),
  });
  redirect(`/guru/ujian/${assessment.id}?disimpan=terbit`);
}

export async function releaseResults(_: AssessmentState, formData: FormData): Promise<AssessmentState> {
  const user = await requireTeacher();
  const owned = await ownAssessment(String(formData.get("assessmentId") ?? ""), user.teacherId);
  if (!owned) return { error: "Kuis tidak ditemukan." };
  const { assessment, course } = owned;
  if (assessment.showResults !== "MANUAL" || assessment.status !== "PUBLISHED") return { error: "Hasil kuis ini tidak dirilis manual." };
  if (assessment.resultsReleasedAt) return { error: "Hasil sudah dirilis." };

  await prisma.assessment.update({ where: { id: assessment.id }, data: { resultsReleasedAt: new Date() } });
  await writeAudit({
    actorId: user.id,
    actorRole: "GURU",
    action: "assessment.release",
    entityType: "Assessment",
    entityId: assessment.id,
    summary: `Merilis hasil "${assessment.title}" untuk ${course.subject.name} ${course.classGroup.name}`,
  });
  const attempts = await prisma.assessmentAttempt.findMany({
    where: { assessmentId: assessment.id, status: "GRADED" },
    distinct: ["studentId"],
    select: { student: { select: { userId: true } } },
  });
  await prisma.notification.createMany({
    data: attempts.map((a) => ({
      userId: a.student.userId,
      type: "GRADE" as const,
      title: `Hasil terbit: ${assessment.title}`,
      body: `${course.subject.name}. Buka untuk melihat nilai dan pembahasan.`,
      link: `/siswa/ujian/${assessment.id}`,
    })),
  });
  redirect(`/guru/ujian/${assessment.id}?tab=hasil&dirilis=1`);
}

export async function deleteAssessment(_: AssessmentState, formData: FormData): Promise<AssessmentState> {
  const user = await requireTeacher();
  const owned = await ownAssessment(String(formData.get("assessmentId") ?? ""), user.teacherId);
  if (!owned) return { error: "Kuis tidak ditemukan." };
  if (owned.assessment._count.attempts > 0) return { error: "Kuis yang sudah dikerjakan siswa tidak bisa dihapus." };
  await prisma.assessment.delete({ where: { id: owned.assessment.id } });
  await writeAudit({
    actorId: user.id,
    actorRole: "GURU",
    action: "assessment.delete",
    entityType: "Assessment",
    entityId: owned.assessment.id,
    summary: `Menghapus "${owned.assessment.title}" dari ${owned.course.subject.name} ${owned.course.classGroup.name}`,
  });
  redirect(`/guru/kelas/${owned.course.id}?tab=kuis`);
}

export async function gradeEssays(_: EssayState, formData: FormData): Promise<EssayState> {
  const user = await requireTeacher();
  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { id: String(formData.get("attemptId") ?? "") },
    select: { id: true, status: true, totalScore: true, submittedAt: true, assessmentId: true, student: { select: { userId: true, user: { select: { name: true } } } } },
  });
  if (!attempt || attempt.status === "IN_PROGRESS") return { error: "Pengerjaan tidak ditemukan atau belum dikumpulkan." };
  const owned = await ownAssessment(attempt.assessmentId, user.teacherId);
  if (!owned) return { error: "Kuis ini bukan dari kelas yang kamu ampu." };

  const essays = await prisma.assessmentQuestion.findMany({
    where: { assessmentId: owned.assessment.id, question: { type: "ESSAY" } },
    select: { questionId: true, points: true, question: { select: { answers: { where: { attemptId: attempt.id }, select: { essayAnswer: true } } } } },
  });
  const errors: Record<string, string> = {};
  const updates: { questionId: string; score: number; feedback: string | null }[] = [];
  for (const essay of essays) {
    if (!essay.question.answers[0]?.essayAnswer?.trim()) continue;
    const raw = String(formData.get(`score:${essay.questionId}`) ?? "").trim();
    if (raw === "") continue;
    const score = Number(raw);
    if (!Number.isFinite(score) || score < 0 || score > essay.points) {
      errors[essay.questionId] = `Nilai antara 0 dan ${formatDecimal(essay.points)}.`;
      continue;
    }
    const feedback = String(formData.get(`feedback:${essay.questionId}`) ?? "").trim().slice(0, 2000);
    updates.push({ questionId: essay.questionId, score: Math.round(score * 10) / 10, feedback: feedback || null });
  }
  if (Object.keys(errors).length) return { errors };
  if (updates.length === 0) return { error: "Isi nilai minimal satu jawaban uraian." };

  const now = new Date();
  await prisma.$transaction(
    updates.map((u) =>
      prisma.attemptAnswer.update({
        where: { attemptId_questionId: { attemptId: attempt.id, questionId: u.questionId } },
        data: { score: u.score, feedback: u.feedback, gradedById: user.id, gradedAt: now },
      }),
    ),
  );
  const result = await gradeAttempt(attempt.id, attempt.submittedAt ?? now);
  const after = await prisma.assessmentAttempt.findUnique({ where: { id: attempt.id }, select: { totalScore: true } });
  const studentName = attempt.student.user.name;
  if (after?.totalScore !== null && after?.totalScore !== undefined) {
    const changed = attempt.totalScore !== null && attempt.totalScore !== after.totalScore;
    await writeAudit({
      actorId: user.id,
      actorRole: "GURU",
      action: changed ? "grade.change" : "grade.set",
      entityType: "AssessmentAttempt",
      entityId: attempt.id,
      summary: changed
        ? `Mengubah nilai ${studentName} untuk "${owned.assessment.title}" dari ${formatDecimal(attempt.totalScore!)} menjadi ${formatDecimal(after.totalScore)}`
        : `Memberi nilai ${formatDecimal(after.totalScore)} untuk ${studentName} pada "${owned.assessment.title}"`,
      metadata: { before: attempt.totalScore, after: after.totalScore },
    });
    if (resultsVisible(owned.assessment)) {
      await prisma.notification.create({
        data: { userId: attempt.student.userId, type: "GRADE", title: `Nilai terbit: ${owned.assessment.title}`, body: `Nilaimu ${formatDecimal(after.totalScore)}`, link: `/siswa/ujian/${owned.assessment.id}` },
      });
    }
  }
  refresh();
  return { message: result?.pending ? `Tersimpan. Masih ada ${result.pending} jawaban uraian yang belum dinilai.` : `Nilai ${studentName} tersimpan.` };
}
