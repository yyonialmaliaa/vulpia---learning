"use server";

import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { assessmentPhase, SUBMIT_GRACE_MS } from "@/lib/assessments";
import { requireStudent } from "@/lib/auth/dal";
import { finalizeExpiredAttempts, getStudentAssessment, gradeAttempt } from "@/lib/courses/assessments";
import { prisma } from "@/lib/prisma";

export type StartState = { error?: string } | undefined;
export type AnswerInput = { questionId: string; optionId?: string | null; essay?: string | null };
export type SaveResult = { savedAt: string } | { expired: true } | { error: string };

function shuffle<T>(items: T[]) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export async function startAttempt(_: StartState, formData: FormData): Promise<StartState> {
  const user = await requireStudent();
  const found = await getStudentAssessment(String(formData.get("assessmentId") ?? ""), user.studentId);
  if (!found) return { error: "Kuis tidak ditemukan." };
  const { assessment } = found;
  const now = new Date();
  const phase = assessmentPhase(assessment, now);
  if (phase === "akan") return { error: "Kuis belum dibuka." };
  if (phase === "tutup") return { error: "Kuis sudah ditutup." };

  await finalizeExpiredAttempts({ assessmentId: assessment.id, studentId: user.studentId }, { grace: false });
  const attempts = await prisma.assessmentAttempt.findMany({ where: { assessmentId: assessment.id, studentId: user.studentId }, select: { number: true, status: true } });
  if (attempts.some((a) => a.status === "IN_PROGRESS")) redirect(`/siswa/ujian/${assessment.id}/kerjakan`);
  if (attempts.length >= assessment.maxAttempts) return { error: "Kesempatan mengerjakan sudah habis." };

  const items = await prisma.assessmentQuestion.findMany({
    where: { assessmentId: assessment.id },
    orderBy: { order: "asc" },
    select: { questionId: true, question: { select: { type: true, options: { orderBy: { order: "asc" }, select: { id: true } } } } },
  });
  if (items.length === 0) return { error: "Kuis ini belum punya soal. Hubungi gurumu." };
  const questionOrder = items.map((i) => i.questionId);
  const optionOrder = Object.fromEntries(
    items
      .filter((i) => i.question.type === "MULTIPLE_CHOICE")
      .map((i) => {
        const ids = i.question.options.map((o) => o.id);
        return [i.questionId, assessment.shuffleOptions ? shuffle(ids) : ids];
      }),
  );
  const deadline = Math.min(now.getTime() + assessment.durationMinutes * 60_000, assessment.closesAt.getTime());

  try {
    await prisma.assessmentAttempt.create({
      data: {
        assessmentId: assessment.id,
        studentId: user.studentId,
        number: attempts.length + 1,
        deadlineAt: new Date(deadline),
        questionOrder: assessment.shuffleQuestions ? shuffle(questionOrder) : questionOrder,
        optionOrder,
      },
    });
  } catch (error) {
    // Klik ganda: pengerjaan dengan nomor yang sama sudah dibuat oleh permintaan pertama
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
  }
  redirect(`/siswa/ujian/${assessment.id}/kerjakan`);
}

async function openAttempt(attemptId: string, studentId: string) {
  if (typeof attemptId !== "string") return null;
  return prisma.assessmentAttempt.findFirst({
    where: { id: attemptId, studentId },
    select: { id: true, status: true, deadlineAt: true, assessmentId: true, questionOrder: true },
  });
}

async function storeAnswers(attempt: { id: string; questionOrder: unknown }, answers: AnswerInput[]) {
  if (!Array.isArray(answers) || answers.length === 0) return;
  const allowed = new Set(Array.isArray(attempt.questionOrder) ? (attempt.questionOrder as string[]) : []);
  const valid = answers.filter((a) => a && typeof a.questionId === "string" && allowed.has(a.questionId)).slice(0, 200);
  if (valid.length === 0) return;
  const questions = await prisma.question.findMany({
    where: { id: { in: valid.map((a) => a.questionId) } },
    select: { id: true, type: true, options: { select: { id: true } } },
  });
  const byId = new Map(questions.map((q) => [q.id, q]));
  const writes = valid.flatMap((answer) => {
    const question = byId.get(answer.questionId);
    if (!question) return [];
    const key = { attemptId_questionId: { attemptId: attempt.id, questionId: question.id } };
    if (question.type === "ESSAY") {
      const essayAnswer = typeof answer.essay === "string" ? answer.essay.slice(0, 10_000) : null;
      return [prisma.attemptAnswer.upsert({ where: key, create: { attemptId: attempt.id, questionId: question.id, essayAnswer }, update: { essayAnswer } })];
    }
    const selectedOptionId = typeof answer.optionId === "string" && question.options.some((o) => o.id === answer.optionId) ? answer.optionId : null;
    return [prisma.attemptAnswer.upsert({ where: key, create: { attemptId: attempt.id, questionId: question.id, selectedOptionId }, update: { selectedOptionId } })];
  });
  await prisma.$transaction(writes);
}

export async function saveAnswers(attemptId: string, answers: AnswerInput[]): Promise<SaveResult> {
  const user = await requireStudent();
  const attempt = await openAttempt(attemptId, user.studentId);
  if (!attempt) return { error: "Pengerjaan tidak ditemukan." };
  if (attempt.status !== "IN_PROGRESS" || Date.now() > attempt.deadlineAt.getTime() + SUBMIT_GRACE_MS) return { expired: true };
  await storeAnswers(attempt, answers);
  return { savedAt: new Date().toISOString() };
}

export async function submitAttempt(attemptId: string, answers: AnswerInput[]): Promise<{ error: string } | undefined> {
  const user = await requireStudent();
  const attempt = await openAttempt(attemptId, user.studentId);
  if (!attempt) return { error: "Pengerjaan tidak ditemukan." };
  if (attempt.status === "IN_PROGRESS") {
    const now = Date.now();
    const late = now > attempt.deadlineAt.getTime() + SUBMIT_GRACE_MS;
    if (!late) await storeAnswers(attempt, answers);
    await gradeAttempt(attempt.id, late ? attempt.deadlineAt : new Date(Math.min(now, attempt.deadlineAt.getTime())));
  }
  redirect(`/siswa/ujian/${attempt.assessmentId}?selesai=1`);
}
