import { ArrowLeft, ChevronRight, ClipboardCheck, ClipboardList, Clock3, Pencil, UserRoundX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteAssignment } from "@/components/courses/assignment-forms";
import { FileList } from "@/components/courses/file-list";
import { DueBadge } from "@/components/dashboard/due-badge";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { StatTile } from "@/components/ui/stat-tile";
import { SUBMISSION_TYPE, taskState } from "@/lib/assignments";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherAssignment } from "@/lib/courses/assignments";
import { formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Tugas" };

export default async function TeacherAssignmentPage({ params, searchParams }: PageProps<"/guru/tugas/[id]">) {
  const user = await requireTeacher();
  const { id } = await params;
  const { disimpan } = await searchParams;
  const found = await getTeacherAssignment(id, user.teacherId);
  if (!found) notFound();
  const { assignment, course } = found;
  const now = new Date();

  const [enrollments, submissions] = await Promise.all([
    prisma.classEnrollment.findMany({
      where: { classGroupId: course.classGroupId, academicYearId: course.classGroup.academicYearId },
      orderBy: { student: { user: { name: "asc" } } },
      select: { student: { select: { id: true, user: { select: { name: true, nomorInduk: true } } } } },
    }),
    prisma.submission.findMany({
      where: { assignmentId: assignment.id },
      select: { id: true, studentId: true, status: true, isLate: true, score: true, submittedAt: true },
    }),
  ]);
  const byStudent = new Map(submissions.map((s) => [s.studentId, s]));
  const rows = enrollments
    .map(({ student }) => ({ student, submission: byStudent.get(student.id) }))
    .sort((a, b) => Number(b.submission?.status === "SUBMITTED") - Number(a.submission?.status === "SUBMITTED"));
  const waiting = submissions.filter((s) => s.status === "SUBMITTED").length;
  const graded = submissions.filter((s) => s.status === "GRADED").length;
  const late = submissions.filter((s) => s.isLate).length;
  const missing = enrollments.length - submissions.length;
  const editable = course.semester.status !== "ARCHIVED";
  const firstWaiting = rows.find((r) => r.submission?.status === "SUBMITTED")?.submission;

  return (
    <>
      <Link href={`/guru/kelas/${course.id}?tab=tugas`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {course.subject.name} {course.classGroup.name}
      </Link>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {assignment.section && <p className="font-display text-xs font-bold text-primary-600">{assignment.section.title}</p>}
          <h1 className="mt-1 font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{assignment.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {assignment.status === "PUBLISHED" ? <Badge tone="lime">Terbit</Badge> : <Badge tone="slate">Draf</Badge>}
            {assignment.dueAt < now ? <Badge tone="slate">Tenggat lewat</Badge> : <DueBadge at={assignment.dueAt} now={now} />}
            <Badge tone="outline">Tenggat {formatDateTime(assignment.dueAt)}</Badge>
          </div>
        </div>
        {editable && (
          <div className="flex shrink-0 flex-wrap gap-2">
            {firstWaiting && (
              <ButtonLink href={`/guru/tugas/${assignment.id}/nilai/${firstWaiting.id}`}>
                <ClipboardCheck aria-hidden />
                Mulai menilai
              </ButtonLink>
            )}
            <ButtonLink href={`/guru/tugas/${assignment.id}/ubah`} variant="outline">
              <Pencil aria-hidden />
              Ubah tugas
            </ButtonLink>
          </div>
        )}
      </div>

      {disimpan === "terbit" && (
        <Alert kind="success" className="mb-6">
          Tugas tersimpan dan sudah terbit untuk siswa {course.classGroup.name}.
        </Alert>
      )}
      {disimpan === "draf" && (
        <Alert kind="info" className="mb-6">
          Tugas disimpan sebagai draf. Siswa belum melihatnya sampai kamu terbitkan lewat Ubah tugas.
        </Alert>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Perlu dinilai" value={waiting} icon={ClipboardCheck} tone="peach" hint="Sudah dikumpulkan, belum dinilai" />
        <StatTile label="Sudah dinilai" value={graded} icon={ClipboardList} tone="lime" hint={`Dari ${submissions.length} pengumpulan`} />
        <StatTile label="Terlambat" value={late} icon={Clock3} tone="amber" hint="Dikumpulkan setelah tenggat" />
        <StatTile label="Belum mengumpulkan" value={missing} icon={UserRoundX} tone="periwinkle" hint={`Dari ${enrollments.length} siswa`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card padding="none" className="min-w-0 xl:col-span-7 xl:self-start">
          <div className="px-5 pt-5 sm:px-6 sm:pt-6">
            <CardHeader title="Pengumpulan siswa" description="Yang menunggu nilai ada di urutan atas." className="mb-2" />
          </div>
          <ul className="divide-y divide-line">
            {rows.map(({ student, submission }) => {
              const state = taskState(assignment.dueAt, submission, now);
              const content = (
                <>
                  <Avatar name={student.user.name} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-break-word text-sm font-semibold">{student.user.name}</span>
                    <span className="block text-xs text-ink-muted">{submission ? `Dikumpulkan ${formatDateTime(submission.submittedAt)}` : `NIS ${student.user.nomorInduk ?? "-"}`}</span>
                  </span>
                  <Badge tone={state.tone}>{state.label}</Badge>
                </>
              );
              return (
                <li key={student.id}>
                  {submission ? (
                    <Link href={`/guru/tugas/${assignment.id}/nilai/${submission.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-canvas/70 sm:px-6">
                      {content}
                      <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden />
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 px-5 py-3 sm:px-6">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="min-w-0 space-y-6 xl:col-span-5">
          <Card>
            <CardHeader title="Petunjuk" description={SUBMISSION_TYPE[assignment.submissionType].label + (assignment.allowLateSubmission ? " · menerima terlambat" : " · tidak menerima terlambat")} />
            <p className="text-sm leading-relaxed whitespace-pre-line text-ink-soft">{assignment.instructions}</p>
            {assignment.files.length > 0 && (
              <div className="mt-4">
                <FileList files={assignment.files} />
              </div>
            )}
          </Card>
          {editable && submissions.length === 0 && (
            <Card>
              <CardHeader title="Hapus tugas" description="Hanya bisa selama belum ada siswa yang mengumpulkan." />
              <DeleteAssignment assignmentId={assignment.id} title={assignment.title} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
