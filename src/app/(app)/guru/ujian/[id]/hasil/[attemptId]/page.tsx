import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EssayGradingForm } from "@/components/assessments/assessment-forms";
import { AttemptReview } from "@/components/assessments/question-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { requireTeacher } from "@/lib/auth/dal";
import { getAttemptReview, getTeacherAssessment } from "@/lib/courses/assessments";
import { formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { formatDecimal } from "@/lib/utils";

export const metadata: Metadata = { title: "Hasil pengerjaan" };

export default async function AttemptResultPage({ params }: PageProps<"/guru/ujian/[id]/hasil/[attemptId]">) {
  const user = await requireTeacher();
  const { id, attemptId } = await params;
  const found = await getTeacherAssessment(id, user.teacherId);
  if (!found) notFound();
  const { assessment, course } = found;
  const review = await getAttemptReview(attemptId);
  if (!review || review.attempt.assessmentId !== assessment.id || review.attempt.status === "IN_PROGRESS") notFound();
  const { attempt, items } = review;

  const [student, next] = await Promise.all([
    prisma.student.findUnique({ where: { id: attempt.studentId }, select: { user: { select: { name: true, nomorInduk: true } } } }),
    prisma.assessmentAttempt.findFirst({
      where: { assessmentId: assessment.id, status: "SUBMITTED", id: { not: attempt.id } },
      orderBy: { submittedAt: "asc" },
      select: { id: true },
    }),
  ]);
  const editable = course.semester.status !== "ARCHIVED";
  const essays = items.filter((i) => i.type === "ESSAY" && i.essayAnswer?.trim());
  const objective = items.filter((i) => !essays.includes(i));
  const earned = items.reduce((s, i) => s + (i.score ?? 0), 0);
  const minutes = attempt.submittedAt ? Math.max(1, Math.round((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 60_000)) : null;
  const name = student?.user.name ?? "Siswa";

  return (
    <>
      <Link href={`/guru/ujian/${assessment.id}?tab=hasil`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {assessment.title}
      </Link>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={name} size="lg" className="ring-4 ring-white" />
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight">{name}</h1>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {attempt.status === "GRADED" ? <Badge tone="lime">Dinilai</Badge> : <Badge tone="peach">Perlu dikoreksi</Badge>}
              <Badge tone="outline">
                {course.subject.name} {course.classGroup.name}
              </Badge>
              {assessment.maxAttempts > 1 && <Badge tone="slate">Pengerjaan ke-{attempt.number}</Badge>}
            </div>
          </div>
        </div>
        {next && (
          <ButtonLink href={`/guru/ujian/${assessment.id}/hasil/${next.id}`} variant="outline">
            Koreksi berikutnya
            <ArrowRight aria-hidden />
          </ButtonLink>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-8">
          {essays.length > 0 && (
            <Card>
              <CardHeader title="Koreksi uraian" description="Nilai akhir dihitung ulang otomatis setelah disimpan." />
              {editable ? (
                <EssayGradingForm
                  attemptId={attempt.id}
                  items={essays.map((e) => ({
                    questionId: e.questionId,
                    number: e.number,
                    prompt: e.prompt,
                    guide: e.explanation,
                    points: e.points,
                    answer: e.essayAnswer ?? "",
                    score: e.score,
                    feedback: e.feedback ?? "",
                  }))}
                />
              ) : (
                <AttemptReview items={essays} />
              )}
            </Card>
          )}
          {objective.length > 0 && (
            <section aria-labelledby="jawaban-objektif">
              <h2 id="jawaban-objektif" className="mb-3 font-display text-lg font-bold">
                {essays.length ? "Soal lainnya" : "Jawaban"}
              </h2>
              <AttemptReview items={objective} />
            </section>
          )}
        </div>

        <div className="min-w-0 xl:col-span-4">
          <section className={attempt.status === "GRADED" ? "rounded-2xl bg-secondary-300 p-5 sm:p-6" : "rounded-2xl bg-peach-100 p-5 sm:p-6"} aria-labelledby="ringkasan-nilai">
            <p id="ringkasan-nilai" className="font-display text-xs font-bold">
              {attempt.status === "GRADED" ? "Nilai" : "Nilai sementara"}
            </p>
            <p className="mt-1 font-display text-5xl font-extrabold">
              {attempt.totalScore !== null ? formatDecimal(attempt.totalScore) : "-"}
              <span className="ml-1 text-base font-semibold">/100</span>
            </p>
            <p className="mt-1 text-sm">
              {formatDecimal(earned)} dari {formatDecimal(review.totalPoints)} poin
              {attempt.status !== "GRADED" && ", menunggu koreksi uraian"}
            </p>
            <dl className="mt-4 space-y-1.5 rounded-2xl bg-white/80 p-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Mulai</dt>
                <dd className="font-semibold">{formatDateTime(attempt.startedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">Selesai</dt>
                <dd className="font-semibold">{attempt.submittedAt ? formatDateTime(attempt.submittedAt) : "-"}</dd>
              </div>
              {minutes && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-muted">Lama mengerjakan</dt>
                  <dd className="font-semibold">
                    {minutes} dari {assessment.durationMinutes} menit
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-ink-muted">NIS</dt>
                <dd className="font-semibold">{student?.user.nomorInduk ?? "-"}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}
