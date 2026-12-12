"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { MAX_OPTIONS, TRUE_FALSE_OPTIONS } from "@/lib/assessments";
import { requireTeacher } from "@/lib/auth/dal";
import { bankScope, getTeacherAssessment, getTeacherSubjects, questionLocked } from "@/lib/courses/assessments";
import { prisma } from "@/lib/prisma";
import { fieldErrors, optionalText } from "@/lib/validation";

type QuestionField = "subjectId" | "type" | "prompt" | "options" | "explanation" | "topic" | "difficulty" | "gradeLevel" | "defaultPoints";
export type QuestionState = { errors?: Partial<Record<QuestionField, string>>; error?: string } | undefined;

const questionSchema = z.object({
  subjectId: z.string().min(1, "Pilih mata pelajaran."),
  type: z.enum(["MULTIPLE_CHOICE", "TRUE_FALSE", "ESSAY"], "Pilih jenis soal."),
  prompt: z.string().trim().min(5, "Tulis pertanyaan minimal 5 huruf.").max(5000, "Pertanyaan terlalu panjang."),
  explanation: optionalText(z.string().trim().max(5000, "Pembahasan terlalu panjang.")),
  topic: optionalText(z.string().trim().max(120, "Topik terlalu panjang.")),
  difficulty: optionalText(z.enum(["EASY", "MEDIUM", "HARD"], "Pilih tingkat kesulitan.")),
  gradeLevel: optionalText(z.coerce.number().refine((v) => [10, 11, 12].includes(v), "Pilih kelas.")),
  defaultPoints: z.coerce.number("Isi poin dengan angka.").min(1, "Poin minimal 1.").max(100, "Poin maksimal 100."),
});

const questionInclude = {
  id: true,
  authorId: true,
  subjectId: true,
  assessmentQuestions: { select: { assessment: { select: { _count: { select: { attempts: true } } } } } },
} as const;

/** Pilihan jawaban dari form, membuang baris kosong tapi tetap tahu mana yang ditandai benar */
function readOptions(type: string, formData: FormData) {
  if (type === "ESSAY") return { options: [] as { text: string; isCorrect: boolean }[] };
  const picked = formData.get("correct");
  const correct = typeof picked === "string" && picked !== "" ? Number(picked) : -1;
  if (type === "TRUE_FALSE") {
    if (correct !== 0 && correct !== 1) return { error: "Pilih kunci jawaban." };
    return { options: TRUE_FALSE_OPTIONS.map((text, i) => ({ text, isCorrect: i === correct })) };
  }
  const raw = formData.getAll("options").map((v) => String(v).trim());
  const options = raw.map((text, i) => ({ text, isCorrect: i === correct })).filter((o) => o.text);
  if (options.length < 2) return { error: "Isi minimal dua pilihan jawaban." };
  if (options.length > MAX_OPTIONS) return { error: `Maksimal ${MAX_OPTIONS} pilihan jawaban.` };
  if (options.some((o) => o.text.length > 1000)) return { error: "Ada pilihan jawaban yang terlalu panjang." };
  if (!options.some((o) => o.isCorrect)) return { error: "Tandai satu pilihan yang benar." };
  return { options };
}

export async function saveQuestion(_: QuestionState, formData: FormData): Promise<QuestionState> {
  const user = await requireTeacher();
  const questionId = String(formData.get("questionId") ?? "");
  const existing = questionId ? await prisma.question.findUnique({ where: { id: questionId }, select: questionInclude }) : null;
  if (questionId && (!existing || existing.authorId !== user.teacherId)) return { error: "Soal tidak ditemukan." };
  if (existing && questionLocked(existing)) return { error: "Soal ini sudah dikerjakan siswa sehingga tidak bisa diubah. Duplikat soal untuk membuat versi baru." };

  const parsed = questionSchema.safeParse(
    Object.fromEntries(["subjectId", "type", "prompt", "explanation", "topic", "difficulty", "gradeLevel", "defaultPoints"].map((k) => [k, formData.get(k) ?? ""])),
  );
  if (!parsed.success) return { errors: fieldErrors<QuestionField>(parsed.error) };
  const data = parsed.data;
  const subjects = await getTeacherSubjects(user.teacherId);
  if (!subjects.some((s) => s.id === data.subjectId)) return { errors: { subjectId: "Kamu hanya bisa menulis soal untuk mapel yang kamu ampu." } };
  const read = readOptions(data.type, formData);
  if (read.error) return { errors: { options: read.error } };

  const assessmentId = String(formData.get("assessmentId") ?? "");
  const target = assessmentId && !existing ? await getTeacherAssessment(assessmentId, user.teacherId) : null;
  if (assessmentId && !existing && (!target || target.course.subject.id !== data.subjectId || target.assessment._count.attempts > 0)) {
    return { error: "Kuis tujuan tidak ditemukan atau sudah dikerjakan siswa." };
  }

  const values = {
    subjectId: data.subjectId,
    type: data.type,
    prompt: data.prompt,
    explanation: data.explanation ?? null,
    topic: data.topic ?? null,
    difficulty: data.difficulty ?? null,
    gradeLevel: data.gradeLevel ?? null,
    defaultPoints: data.defaultPoints,
    isShared: formData.get("isShared") === "on",
  };
  const options = read.options!.map((o, order) => ({ ...o, order }));
  const id = await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.questionOption.deleteMany({ where: { questionId: existing.id } });
      await tx.question.update({ where: { id: existing.id }, data: { ...values, options: { create: options } } });
      return existing.id;
    }
    const created = await tx.question.create({ data: { ...values, authorId: user.teacherId, options: { create: options } }, select: { id: true } });
    if (target) {
      const last = await tx.assessmentQuestion.aggregate({ where: { assessmentId: target.assessment.id }, _max: { order: true } });
      await tx.assessmentQuestion.create({ data: { assessmentId: target.assessment.id, questionId: created.id, order: (last._max.order ?? -1) + 1, points: data.defaultPoints } });
    }
    return created.id;
  });

  if (target) redirect(`/guru/ujian/${target.assessment.id}?ditambah=1`);
  redirect(`/guru/ujian/bank?mapel=${data.subjectId}&disimpan=${existing ? "ubah" : "baru"}#soal-${id}`);
}

export async function duplicateQuestion(_: QuestionState, formData: FormData): Promise<QuestionState> {
  const user = await requireTeacher();
  const subjects = await getTeacherSubjects(user.teacherId);
  const source = await prisma.question.findFirst({
    where: { AND: [{ id: String(formData.get("questionId") ?? "") }, bankScope(user.teacherId, subjects.map((s) => s.id))] },
    select: { subjectId: true, type: true, prompt: true, explanation: true, topic: true, difficulty: true, gradeLevel: true, defaultPoints: true, options: { orderBy: { order: "asc" }, select: { text: true, isCorrect: true, order: true } } },
  });
  if (!source) return { error: "Soal tidak ditemukan." };
  const { options, ...rest } = source;
  const copy = await prisma.question.create({ data: { ...rest, authorId: user.teacherId, isShared: false, options: { create: options } }, select: { id: true } });
  redirect(`/guru/ujian/bank/${copy.id}?disalin=1`);
}

export async function deleteQuestion(_: QuestionState, formData: FormData): Promise<QuestionState> {
  const user = await requireTeacher();
  const question = await prisma.question.findUnique({
    where: { id: String(formData.get("questionId") ?? "") },
    select: { id: true, authorId: true, subjectId: true, assessmentQuestions: { take: 1, select: { assessment: { select: { title: true } } } } },
  });
  if (!question || question.authorId !== user.teacherId) return { error: "Soal tidak ditemukan." };
  const used = question.assessmentQuestions[0];
  if (used) return { error: `Soal ini masih dipakai di "${used.assessment.title}". Keluarkan dulu dari kuis itu.` };
  await prisma.question.delete({ where: { id: question.id } });
  redirect(`/guru/ujian/bank?mapel=${question.subjectId}&disimpan=hapus`);
}
