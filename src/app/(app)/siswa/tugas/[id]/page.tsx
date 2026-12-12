import { ArrowLeft, MessageSquareText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Foxy } from "@/components/brand/foxy";
import { FileList } from "@/components/courses/file-list";
import { SubmissionForm } from "@/components/courses/submission-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { SUBMISSION_TYPE, taskState } from "@/lib/assignments";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentAssignment } from "@/lib/courses/assignments";
import { dueLabel, formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { uploadRules } from "@/lib/storage/uploads";
import { formatDecimal } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/siswa/tugas/[id]">): Promise<Metadata> {
  const user = await requireStudent();
  const { id } = await params;
  const found = await getStudentAssignment(id, user.studentId);
  return { title: found?.assignment.title ?? "Tugas" };
}

export default async function StudentTaskPage({ params }: PageProps<"/siswa/tugas/[id]">) {
  const user = await requireStudent();
  const { id } = await params;
  const found = await getStudentAssignment(id, user.studentId);
  if (!found) notFound();
  const { assignment, course } = found;
  const now = new Date();

  const [submission, rules] = await Promise.all([
    prisma.submission.findUnique({
      where: { assignmentId_studentId: { assignmentId: assignment.id, studentId: user.studentId } },
      select: {
        status: true,
        isLate: true,
        score: true,
        feedback: true,
        gradedAt: true,
        attempts: {
          orderBy: { number: "desc" },
          select: { id: true, number: true, textAnswer: true, isLate: true, submittedAt: true, files: { select: { id: true, originalName: true, size: true, mimeType: true } } },
        },
      },
    }),
    uploadRules(),
  ]);
  const state = taskState(assignment.dueAt, submission, now);
  const pastDue = now > assignment.dueAt;
  const canSubmit = submission?.status !== "GRADED" && (!pastDue || assignment.allowLateSubmission || submission?.status === "REVISION_REQUESTED");

  return (
    <>
      <Link href={`/siswa/kelas/${course.id}?tab=tugas`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {course.subject.name}
      </Link>
      <div className="mb-6">
        {assignment.section && <p className="font-display text-xs font-bold text-primary-600">{assignment.section.title}</p>}
        <h1 className="mt-1 font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{assignment.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone={state.tone}>{state.label}</Badge>
          <Badge tone="outline">Tenggat {formatDateTime(assignment.dueAt)}</Badge>
          <Badge tone="slate">{course.teacher.user.name}</Badge>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-7">
          <Card>
            <CardHeader title="Petunjuk" description={SUBMISSION_TYPE[assignment.submissionType].label} />
            <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink">{assignment.instructions}</p>
            {assignment.files.length > 0 && (
              <div className="mt-4">
                <FileList files={assignment.files} />
              </div>
            )}
          </Card>

          {submission && submission.attempts.length > 0 && (
            <Card>
              <CardHeader title="Pengumpulanmu" description={`${submission.attempts.length} kali dikumpulkan`} />
              <ol className="space-y-3">
                {submission.attempts.map((attempt, index) => (
                  <li key={attempt.id} className="rounded-2xl bg-canvas p-4">
                    <p className="text-xs font-semibold text-ink-soft">
                      {index === 0 ? "Terbaru" : `Ke-${attempt.number}`} · {formatDateTime(attempt.submittedAt)}
                      {attempt.isLate && " · terlambat"}
                    </p>
                    {attempt.textAnswer && <p className="mt-2 text-sm leading-relaxed whitespace-pre-line">{attempt.textAnswer}</p>}
                    {attempt.files.length > 0 && (
                      <div className="mt-2">
                        <FileList files={attempt.files} />
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-5">
          {submission?.status === "GRADED" && (
            <section className="rounded-2xl bg-secondary-300 p-5 sm:p-6" aria-labelledby="nilai-tugas">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p id="nilai-tugas" className="font-display text-xs font-bold text-secondary-900">
                    Nilaimu
                  </p>
                  <p className="mt-1 font-display text-5xl font-extrabold text-secondary-950">
                    {formatDecimal(submission.score ?? 0)}
                    <span className="ml-1 text-base font-semibold text-secondary-900">/100</span>
                  </p>
                  <p className="mt-1 text-sm text-secondary-900">
                    {(submission.score ?? 0) >= course.passingScore ? "Tuntas" : "Belum tuntas"}, nilai minimal {course.passingScore}
                  </p>
                </div>
                {(submission.score ?? 0) >= course.passingScore && <Foxy variant="cheer" alt="" sizes="96px" className="h-24 w-auto shrink-0" />}
              </div>
              {submission.feedback && (
                <div className="mt-4 rounded-2xl bg-white/80 p-4 text-sm">
                  <p className="flex items-center gap-1.5 font-display font-bold">
                    <MessageSquareText className="size-4" aria-hidden />
                    Komentar guru
                  </p>
                  <p className="mt-1 leading-relaxed whitespace-pre-line text-ink-soft">{submission.feedback}</p>
                </div>
              )}
            </section>
          )}

          {submission?.status === "REVISION_REQUESTED" && submission.feedback && (
            <Alert kind="error">
              <strong>Guru meminta revisi.</strong> {submission.feedback}
            </Alert>
          )}

          {submission?.status !== "GRADED" && (
            <Card>
              <CardHeader
                title={submission ? "Kumpulkan ulang" : "Kumpulkan tugas"}
                description={pastDue ? "Tenggat sudah lewat." : `Tenggat ${dueLabel(assignment.dueAt, now).toLowerCase()}.`}
              />
              {canSubmit ? (
                <>
                  {pastDue && submission?.status !== "REVISION_REQUESTED" && (
                    <p className="mb-4 rounded-2xl bg-tertiary-50 p-3 text-sm text-tertiary-900">Masih bisa dikumpulkan, tapi akan tercatat terlambat.</p>
                  )}
                  <SubmissionForm assignmentId={assignment.id} submissionType={assignment.submissionType} uploadRules={rules} resubmit={Boolean(submission)} />
                </>
              ) : (
                <p className="text-sm text-ink-muted">Guru tidak menerima pengumpulan setelah tenggat. Hubungi gurumu kalau ada kendala.</p>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
