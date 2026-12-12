import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MaterialForm } from "@/components/courses/material-form";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { timeAgo } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { uploadRules } from "@/lib/storage/uploads";

export const metadata: Metadata = { title: "Ubah materi" };

export default async function EditMaterialPage({ params }: PageProps<"/guru/kelas/[id]/materi/[materialId]">) {
  const user = await requireTeacher();
  const { id, materialId } = await params;
  const course = await getTeacherCourse(id, user.teacherId);
  if (!course) notFound();

  const [material, sections, rules, enrollments] = await Promise.all([
    prisma.material.findFirst({
      where: { id: materialId, courseId: course.id },
      select: {
        id: true,
        title: true,
        type: true,
        description: true,
        url: true,
        allowDownload: true,
        status: true,
        sectionId: true,
        files: { orderBy: { createdAt: "asc" }, select: { id: true, originalName: true, size: true } },
        progress: { select: { studentId: true, completedAt: true, lastOpenedAt: true } },
      },
    }),
    prisma.courseSection.findMany({ where: { courseId: course.id }, orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { id: true, title: true } }),
    uploadRules(),
    prisma.classEnrollment.findMany({
      where: { classGroupId: course.classGroupId, academicYearId: course.classGroup.academicYearId },
      orderBy: { student: { user: { name: "asc" } } },
      select: { student: { select: { id: true, user: { select: { name: true } } } } },
    }),
  ]);
  if (!material) notFound();
  const progressBy = new Map(material.progress.map((p) => [p.studentId, p]));
  const done = material.progress.filter((p) => p.completedAt).length;
  const editable = course.semester.status !== "ARCHIVED";
  const now = new Date();

  return (
    <>
      <Link href={`/guru/kelas/${course.id}?tab=materi`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {course.subject.name} {course.classGroup.name}
      </Link>
      <PageHeader title={material.title} description={material.status === "PUBLISHED" ? "Materi ini sudah terbit." : "Materi ini masih draf, siswa belum melihatnya."} />
      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="min-w-0 xl:col-span-8 xl:self-start">
          {editable ? (
            <MaterialForm
              courseId={course.id}
              sections={sections}
              uploadRules={rules}
              defaults={{
                id: material.id,
                sectionId: material.sectionId ?? sections[0]?.id ?? "",
                title: material.title,
                type: material.type,
                description: material.description ?? "",
                url: material.url ?? "",
                allowDownload: material.allowDownload,
                published: material.status === "PUBLISHED",
                files: material.files.map((f) => ({ id: f.id, name: f.originalName, size: f.size })),
              }}
            />
          ) : (
            <p className="text-sm text-ink-muted">Semester kelas ini sudah diarsipkan, materinya tidak bisa diubah.</p>
          )}
        </Card>
        <Card className="min-w-0 xl:col-span-4 xl:self-start">
          <CardHeader title="Progres siswa" description={`${done} dari ${enrollments.length} siswa menandai selesai.`} />
          <ul className="divide-y divide-line">
            {enrollments.map(({ student }) => {
              const progress = progressBy.get(student.id);
              return (
                <li key={student.id} className="flex items-center gap-3 py-2.5">
                  <Avatar name={student.user.name} size="xs" />
                  <span className="min-w-0 flex-1 wrap-break-word text-sm">{student.user.name}</span>
                  <span className={`shrink-0 text-xs ${progress?.completedAt ? "font-semibold text-secondary-700" : "text-ink-muted"}`}>
                    {progress?.completedAt ? "Selesai" : progress ? `Dibuka ${timeAgo(progress.lastOpenedAt, now, true)}` : "Belum dibuka"}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}
