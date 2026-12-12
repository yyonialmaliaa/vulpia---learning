import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GradeForm } from "@/components/courses/assignment-forms";
import { FileList } from "@/components/courses/file-list";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { taskState } from "@/lib/assignments";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherAssignment } from "@/lib/courses/assignments";
import { formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Penilaian tugas" };

export default async function GradeSubmissionPage({ params }: PageProps<"/guru/tugas/[id]/nilai/[submissionId]">) {
  const user = await requireTeacher();
  const { id, submissionId } = await params;
  const found = await getTeacherAssignment(id, user.teacherId);
  if (!found) notFound();
  const { assignment, course } = found;

  const submission = await prisma.submission.findFirst({
    where: { id: submissionId, assignmentId: assignment.id },
    select: {
      id: true,
      status: true,
      isLate: true,
      score: true,
      feedback: true,
      submittedAt: true,
      student: { select: { user: { select: { name: true, nomorInduk: true } } } },
      attempts: {
        orderBy: { number: "desc" },
        select: { id: true, number: true, textAnswer: true, isLate: true, submittedAt: true, files: { select: { id: true, originalName: true, size: true, mimeType: true } } },
      },
    },
  });
  if (!submission) notFound();
  const next = await prisma.submission.findFirst({
    where: { assignmentId: assignment.id, status: "SUBMITTED", id: { not: submission.id } },
    orderBy: { submittedAt: "asc" },
    select: { id: true },
  });
  const state = taskState(assignment.dueAt, submission);
  const editable = course.semester.status !== "ARCHIVED";

  return (
    <>
      <Link href={`/guru/tugas/${assignment.id}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {assignment.title}
      </Link>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={submission.student.user.name} size="lg" className="ring-4 ring-white" />
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight">{submission.student.user.name}</h1>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Badge tone={state.tone}>{state.label}</Badge>
              <Badge tone="outline">
                {course.subject.name} {course.classGroup.name}
              </Badge>
            </div>
          </div>
        </div>
        {next && (
          <ButtonLink href={`/guru/tugas/${assignment.id}/nilai/${next.id}`} variant="outline">
            Pengumpulan berikutnya
            <ArrowRight aria-hidden />
          </ButtonLink>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-7">
          {submission.attempts.map((attempt, index) => (
            <Card key={attempt.id}>
              <CardHeader
                title={index === 0 ? "Pengumpulan terbaru" : `Pengumpulan ke-${attempt.number}`}
                description={`${formatDateTime(attempt.submittedAt)}${attempt.isLate ? " · terlambat" : ""}`}
              />
              {attempt.textAnswer && <p className="rounded-2xl bg-canvas p-4 text-sm leading-relaxed whitespace-pre-line">{attempt.textAnswer}</p>}
              {attempt.files.length > 0 && (
                <div className={attempt.textAnswer ? "mt-3" : undefined}>
                  <FileList files={attempt.files} />
                </div>
              )}
              {!attempt.textAnswer && attempt.files.length === 0 && <p className="text-sm text-ink-muted">Tidak ada isi.</p>}
            </Card>
          ))}
        </div>
        <Card className="min-w-0 xl:col-span-5 xl:self-start">
          <CardHeader title="Penilaian" description={`Tenggat ${formatDateTime(assignment.dueAt)}`} />
          {editable ? (
            <GradeForm submissionId={submission.id} score={submission.score} feedback={submission.feedback ?? ""} graded={submission.status === "GRADED"} />
          ) : (
            <p className="text-sm text-ink-muted">Semester sudah diarsipkan, nilai tidak bisa diubah.</p>
          )}
        </Card>
      </div>
    </>
  );
}
