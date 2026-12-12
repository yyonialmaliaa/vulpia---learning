import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AttemptRunner, type RunnerQuestion } from "@/components/assessments/attempt-runner";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentAssessment, gradeAttempt } from "@/lib/courses/assessments";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Mengerjakan kuis" };

export default async function TakeAssessmentPage({ params }: PageProps<"/siswa/ujian/[id]/kerjakan">) {
  const user = await requireStudent();
  const { id } = await params;
  const found = await getStudentAssessment(id, user.studentId);
  if (!found) notFound();
  const { assessment } = found;

  const attempt = await prisma.assessmentAttempt.findFirst({
    where: { assessmentId: assessment.id, studentId: user.studentId, status: "IN_PROGRESS" },
    orderBy: { number: "desc" },
    select: { id: true, deadlineAt: true, questionOrder: true, optionOrder: true, answers: { select: { questionId: true, selectedOptionId: true, essayAnswer: true } } },
  });
  if (!attempt) redirect(`/siswa/ujian/${assessment.id}`);
  const now = new Date();
  if (attempt.deadlineAt <= now) {
    await gradeAttempt(attempt.id, attempt.deadlineAt);
    redirect(`/siswa/ujian/${assessment.id}?selesai=1`);
  }

  const items = await prisma.assessmentQuestion.findMany({
    where: { assessmentId: assessment.id },
    select: {
      questionId: true,
      points: true,
      question: { select: { type: true, prompt: true, options: { orderBy: { order: "asc" }, select: { id: true, text: true } } } },
    },
  });
  const byId = new Map(items.map((i) => [i.questionId, i]));
  const order = attempt.questionOrder as string[];
  const optionOrder = (attempt.optionOrder ?? {}) as Record<string, string[]>;
  const questions: RunnerQuestion[] = order.flatMap((questionId) => {
    const item = byId.get(questionId);
    if (!item) return [];
    const seen = optionOrder[questionId];
    const options = seen ? [...item.question.options].sort((a, b) => seen.indexOf(a.id) - seen.indexOf(b.id)) : item.question.options;
    return [{ id: questionId, type: item.question.type, prompt: item.question.prompt, points: item.points, options }];
  });

  return (
    <AttemptRunner
      attemptId={attempt.id}
      title={assessment.title}
      deadlineAt={attempt.deadlineAt.toISOString()}
      serverNow={now.toISOString()}
      questions={questions}
      initialAnswers={Object.fromEntries(attempt.answers.map((a) => [a.questionId, { optionId: a.selectedOptionId, essay: a.essayAnswer }]))}
    />
  );
}
