import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MaterialForm } from "@/components/courses/material-form";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { prisma } from "@/lib/prisma";
import { uploadRules } from "@/lib/storage/uploads";

export const metadata: Metadata = { title: "Tambah materi" };

export default async function NewMaterialPage({ params, searchParams }: PageProps<"/guru/kelas/[id]/materi/baru">) {
  const user = await requireTeacher();
  const { id } = await params;
  const { bab } = await searchParams;
  const course = await getTeacherCourse(id, user.teacherId);
  if (!course || course.semester.status === "ARCHIVED") notFound();

  const [sections, rules] = await Promise.all([
    prisma.courseSection.findMany({ where: { courseId: course.id }, orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { id: true, title: true } }),
    uploadRules(),
  ]);
  const back = `/guru/kelas/${course.id}?tab=materi`;

  return (
    <>
      <Link href={back} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {course.subject.name} {course.classGroup.name}
      </Link>
      <PageHeader title="Tambah materi" description="Simpan sebagai draf kalau belum siap dibagikan. Siswa hanya melihat materi yang sudah terbit." />
      <Card className="max-w-4xl">
        {sections.length === 0 ? (
          <EmptyState title="Buat bab dulu" description="Materi selalu berada di dalam bab. Tambahkan bab dari halaman kelas." />
        ) : (
          <MaterialForm
            courseId={course.id}
            sections={sections}
            uploadRules={rules}
            defaults={{
              sectionId: sections.find((s) => s.id === bab)?.id ?? sections[sections.length - 1].id,
              title: "",
              type: "TEXT",
              description: "",
              url: "",
              allowDownload: true,
              published: false,
              files: [],
            }}
          />
        )}
      </Card>
    </>
  );
}
