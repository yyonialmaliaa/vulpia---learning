import "server-only";
import type { ReviewItem } from "@/components/assessments/question-card";
import type { Prisma } from "@/generated/prisma/client";
import { SUBMIT_GRACE_MS, toPercent } from "@/lib/assessments";
import { getStudentCourse, getTeacherCourse } from "@/lib/courses/access";
import { prisma } from "@/lib/prisma";

const assessmentSelect = {
  id: true,
  courseId: true,
  title: true,
  description: true,
  type: true,
  durationMinutes: true,
  opensAt: true,
  closesAt: true,
  maxAttempts: true,
  shuffleQuestions: true,
  shuffleOptions: true,
  showResults: true,
  resultsReleasedAt: true,
  status: true,
  examSlotId: true,
  examSlot: { select: { startsAt: true, endsAt: true, examPeriod: { select: { name: true } } } },
  _count: { select: { questions: true, attempts: true } },
} as const;

export async function getTeacherAssessment(assessmentId: string, teacherId: string) {
  const assessment = await prisma.assessment.findUnique({ where: { id: assessmentId }, select: assessmentSelect });
  if (!assessment) return null;
  const course = await getTeacherCourse(assessment.courseId, teacherId);
  return course ? { assessment, course } : null;
}

/** Hanya kuis terbit di kelas yang diikuti siswa */
export async function getStudentAssessment(assessmentId: string, studentId: string) {
  const assessment = await prisma.assessment.findFirst({ where: { id: assessmentId, status: "PUBLISHED" }, select: assessmentSelect });
  if (!assessment) return null;
  const course = await getStudentCourse(assessment.courseId, studentId);
  return course ? { assessment, course } : null;
}

/** Mapel yang pernah atau sedang diampu guru, sumber bank soalnya */
export async function getTeacherSubjects(teacherId: string) {
  return prisma.subject.findMany({
    where: { courses: { some: { teacherId } } },
    orderBy: { name: "asc" },
    select: { id: true, code: true, name: true },
  });
}

/** Soal milik sendiri ditambah soal yang dibagikan guru lain di mapel yang sama */
export function bankScope(teacherId: string, subjectIds: string[]): Prisma.QuestionWhereInput {
  return { subjectId: { in: subjectIds }, OR: [{ authorId: teacherId }, { isShared: true }] };
}

/** Soal yang sudah pernah dikerjakan siswa dikunci supaya nilai lama tidak berubah */
export function questionLocked(question: { assessmentQuestions: { assessment: { _count: { attempts: number } } }[] }) {
  return question.assessmentQuestions.some((aq) => aq.assessment._count.attempts > 0);
}

/**
 * Menilai ulang satu pengerjaan dari jawaban yang tersimpan.
 * Soal objektif dinilai otomatis, uraian kosong bernilai 0, uraian berisi menunggu koreksi guru.
 */
export async function gradeAttempt(attemptId: string, submittedAt: Date) {
  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { id: attemptId },
    select: { id: true, assessmentId: true, submittedAt: true, answers: { select: { questionId: true, selectedOptionId: true, essayAnswer: true, score: true } } },
  });
  if (!attempt) return null;
  const items = await prisma.assessmentQuestion.findMany({
    where: { assessmentId: attempt.assessmentId },
    select: { questionId: true, points: true, question: { select: { type: true, options: { where: { isCorrect: true }, select: { id: true } } } } },
  });
  const answers = new Map(attempt.answers.map((a) => [a.questionId, a]));
  const now = new Date();
  let auto = 0;
  let manual = 0;
  let total = 0;
  let pending = 0;
  let hasEssay = false;
  const writes: Prisma.PrismaPromise<unknown>[] = [];

  for (const item of items) {
    total += item.points;
    const answer = answers.get(item.questionId);
    const key = { attemptId_questionId: { attemptId: attempt.id, questionId: item.questionId } };
    if (item.question.type === "ESSAY") {
      hasEssay = true;
      if (!answer?.essayAnswer?.trim()) {
        writes.push(prisma.attemptAnswer.upsert({ where: key, create: { attemptId: attempt.id, questionId: item.questionId, score: 0, gradedAt: now }, update: { score: 0, gradedAt: now } }));
      } else if (answer.score === null) {
        pending++;
      } else {
        manual += answer.score;
      }
      continue;
    }
    const correct = Boolean(answer?.selectedOptionId && item.question.options.some((o) => o.id === answer.selectedOptionId));
    const score = correct ? item.points : 0;
    auto += score;
    writes.push(
      prisma.attemptAnswer.upsert({
        where: key,
        create: { attemptId: attempt.id, questionId: item.questionId, isCorrect: correct, score, gradedAt: now },
        update: { isCorrect: correct, score, gradedAt: now },
      }),
    );
  }

  writes.push(
    prisma.assessmentAttempt.update({
      where: { id: attempt.id },
      data: {
        status: pending ? "SUBMITTED" : "GRADED",
        submittedAt: attempt.submittedAt ?? submittedAt,
        autoScore: auto,
        manualScore: hasEssay ? manual : null,
        totalScore: pending ? null : toPercent(auto + manual, total),
      },
    }),
  );
  await prisma.$transaction(writes);
  return { pending };
}

/** Soal, jawaban, dan kunci satu pengerjaan dalam urutan yang dilihat siswa */
export async function getAttemptReview(attemptId: string) {
  const attempt = await prisma.assessmentAttempt.findUnique({
    where: { id: attemptId },
    select: {
      id: true,
      assessmentId: true,
      studentId: true,
      number: true,
      status: true,
      startedAt: true,
      deadlineAt: true,
      submittedAt: true,
      totalScore: true,
      questionOrder: true,
      optionOrder: true,
      answers: { select: { questionId: true, selectedOptionId: true, essayAnswer: true, score: true, feedback: true } },
    },
  });
  if (!attempt) return null;
  const items = await prisma.assessmentQuestion.findMany({
    where: { assessmentId: attempt.assessmentId },
    select: {
      questionId: true,
      points: true,
      question: { select: { type: true, prompt: true, explanation: true, options: { orderBy: { order: "asc" }, select: { id: true, text: true, isCorrect: true } } } },
    },
  });
  const byId = new Map(items.map((i) => [i.questionId, i]));
  const answers = new Map(attempt.answers.map((a) => [a.questionId, a]));
  const order = Array.isArray(attempt.questionOrder) ? (attempt.questionOrder as string[]) : items.map((i) => i.questionId);
  const optionOrder = (attempt.optionOrder ?? {}) as Record<string, string[]>;

  const review: ReviewItem[] = order.flatMap((questionId, index) => {
    const item = byId.get(questionId);
    if (!item) return [];
    const answer = answers.get(questionId);
    const seen = optionOrder[questionId];
    const options = seen ? [...item.question.options].sort((a, b) => seen.indexOf(a.id) - seen.indexOf(b.id)) : item.question.options;
    return [
      {
        questionId,
        number: index + 1,
        type: item.question.type,
        prompt: item.question.prompt,
        points: item.points,
        explanation: item.question.explanation,
        options,
        selectedOptionId: answer?.selectedOptionId ?? null,
        essayAnswer: answer?.essayAnswer ?? null,
        score: answer?.score ?? null,
        feedback: answer?.feedback ?? null,
      },
    ];
  });
  return { attempt, items: review, totalPoints: items.reduce((s, i) => s + i.points, 0) };
}

/** Pengerjaan yang ditinggal sampai waktunya habis dikumpulkan dengan jawaban terakhir yang tersimpan */
export async function finalizeExpiredAttempts(where: Prisma.AssessmentAttemptWhereInput, { grace = true } = {}) {
  const limit = new Date(Date.now() - (grace ? SUBMIT_GRACE_MS : 0));
  const expired = await prisma.assessmentAttempt.findMany({
    where: { ...where, status: "IN_PROGRESS", deadlineAt: { lt: limit } },
    select: { id: true, deadlineAt: true },
  });
  for (const attempt of expired) await gradeAttempt(attempt.id, attempt.deadlineAt);
  return expired.length;
}
