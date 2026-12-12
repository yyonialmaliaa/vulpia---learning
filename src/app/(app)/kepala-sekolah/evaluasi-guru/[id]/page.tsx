import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileList } from "@/components/courses/file-list";
import { CourseMonitorList } from "@/components/monitoring/course-monitor-list";
import { EvaluationNoteForm, ReviewModuleForm } from "@/components/monitoring/monitoring-forms";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_META } from "@/lib/auth/roles";
import { getCourseMonitoring } from "@/lib/data/monitoring";
import { getActiveSemester } from "@/lib/data/period";
import { formatDateTime } from "@/lib/datetime";
import { REVIEW_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Evaluasi Guru" };

export default async function TeacherEvaluationPage({ params, searchParams }: PageProps<"/kepala-sekolah/evaluasi-guru/[id]">) {
  await requireRole("KEPALA_SEKOLAH");
  const { id } = await params;
  const { ditinjau } = await searchParams;
  const teacher = await prisma.teacher.findUnique({
    where: { id },
    select: { id: true, position: true, user: { select: { name: true, roles: true } } },
  });
  if (!teacher) notFound();
  const semester = await getActiveSemester();
  const [monitor, modules, notes] = await Promise.all([
    semester ? getCourseMonitoring(semester.id, { teacherId: teacher.id }) : Promise.resolve({ rows: [], gradingRate: null }),
    prisma.teachingModule.findMany({
      where: { teacherId: teacher.id, course: { semesterId: semester?.id ?? "" } },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        status: true,
        reviewNote: true,
        updatedAt: true,
        course: { select: { subject: { select: { name: true } }, classGroup: { select: { name: true } } } },
        files: { select: { id: true, originalName: true, size: true, mimeType: true } },
      },
    }),
    prisma.evaluationNote.findMany({
      where: { teacherId: teacher.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, category: true, content: true, createdAt: true, acknowledgedAt: true, authorRole: true, author: { select: { name: true } } },
    }),
  ]);
  const curriculumStaff = teacher.user.roles.includes("KURIKULUM");
  const returnTo = `/kepala-sekolah/evaluasi-guru/${teacher.id}`;

  return (
    <>
      <Link href="/kepala-sekolah/evaluasi-guru" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Evaluasi Guru
      </Link>
      <div className="mb-6 flex items-center gap-4">
        <Avatar name={teacher.user.name} size="lg" className="ring-4 ring-white" />
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight">{teacher.user.name}</h1>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {teacher.position && <Badge tone="outline">{teacher.position}</Badge>}
            {curriculumStaff && <Badge tone="violet">Staf kurikulum</Badge>}
            <Badge tone="slate">{monitor.rows.length} kelas</Badge>
          </div>
        </div>
      </div>
      {ditinjau === "setuju" && (
        <Alert kind="success" className="mb-6">
          Modul disetujui dan guru sudah diberi tahu.
        </Alert>
      )}
      {ditinjau === "revisi" && (
        <Alert kind="success" className="mb-6">
          Permintaan revisi terkirim ke guru.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-7">
          <section aria-labelledby="kelas-guru">
            <h2 id="kelas-guru" className="mb-3 font-display text-lg font-bold">
              Kelas semester ini
            </h2>
            {monitor.rows.length === 0 ? (
              <Card>
                <EmptyState title="Tidak mengampu kelas semester ini" />
              </Card>
            ) : (
              <CourseMonitorList rows={monitor.rows} showTeacher={false} />
            )}
          </section>
          <Card>
            <CardHeader title="Modul ajar" description={curriculumStaff ? "Guru ini staf kurikulum, jadi modulnya direview kepala sekolah." : "Direview oleh kurikulum."} />
            {modules.length === 0 ? (
              <p className="text-sm text-ink-muted">Belum ada modul ajar semester ini.</p>
            ) : (
              <ul className="space-y-3">
                {modules.map((m) => (
                  <li key={m.id} className="rounded-2xl bg-canvas p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold">{m.title}</p>
                        <p className="text-xs text-ink-muted">
                          {m.course.subject.name} {m.course.classGroup.name} · {formatDateTime(m.updatedAt)}
                        </p>
                      </div>
                      <Badge tone={REVIEW_STATUS[m.status].tone}>{REVIEW_STATUS[m.status].label}</Badge>
                    </div>
                    {m.files.length > 0 && (
                      <div className="mt-2">
                        <FileList files={m.files} />
                      </div>
                    )}
                    {m.reviewNote && <p className="mt-2 text-sm text-ink-soft">{m.reviewNote}</p>}
                    {curriculumStaff && m.status === "SUBMITTED" && (
                      <div className="mt-3 rounded-2xl bg-white p-4">
                        <ReviewModuleForm moduleId={m.id} as="KEPALA_SEKOLAH" returnTo={returnTo} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-5">
          <Card>
            <CardHeader title="Tulis catatan" description="Guru mendapat notifikasi dan bisa menandai sudah dibaca." />
            <EvaluationNoteForm
              as="KEPALA_SEKOLAH"
              teachers={[{ id: teacher.id, name: teacher.user.name }]}
              courses={monitor.rows.map((r) => ({ id: r.id, teacherId: teacher.id, label: `${r.subject.name} · ${r.classGroup.name}` }))}
              defaults={{ teacherId: teacher.id, courseId: "" }}
            />
          </Card>
          <Card>
            <CardHeader title="Riwayat catatan" />
            {notes.length === 0 ? (
              <p className="text-sm text-ink-muted">Belum ada catatan.</p>
            ) : (
              <ul className="space-y-3">
                {notes.map((note) => (
                  <li key={note.id} className="rounded-2xl bg-canvas p-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {note.category && <Badge tone="slate">{note.category}</Badge>}
                      {note.acknowledgedAt ? <Badge tone="lime">Sudah dibaca</Badge> : <Badge tone="amber">Belum dibaca</Badge>}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed">{note.content}</p>
                    <p className="mt-1.5 text-xs text-ink-muted">
                      {note.author.name} ({ROLE_META[note.authorRole].label}) · {formatDateTime(note.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
