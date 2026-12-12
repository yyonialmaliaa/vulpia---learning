import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignmentForm } from "@/components/courses/assignment-forms";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { addDays, wibDateTimeInput, startOfWibDay } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { uploadRules } from "@/lib/storage/uploads";

export const metadata: Metadata = { title: "Buat tugas" };

export default async function NewAssignmentPage({ params, searchParams }: PageProps<"/guru/kelas/[id]/tugas/baru">) {
  const user = await requireTeacher();
  const { id } = await params;
  const { bab } = await searchParams;
  const course = await getTeacherCourse(id, user.teacherId);
  if (!course || course.semester.status === "ARCHIVED") notFound();

  const [sections, rules] = await Promise.all([
    prisma.courseSection.findMany({ where: { courseId: course.id }, orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { id: true, title: true } }),
    uploadRules(),
  ]);
  // Tenggat bawaan: sepekan lagi pukul 23.59 WIB
  const due = new Date(startOfWibDay(addDays(new Date(), 7)).getTime() + (23 * 60 + 59) * 60_000);

  return (
    <>
      <Link href={`/guru/kelas/${course.id}?tab=tugas`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {course.subject.name} {course.classGroup.name}
      </Link>
      <PageHeader title="Buat tugas" description={`Untuk ${course.classGroup._count.enrollments} siswa ${course.classGroup.name}. Nilai tugas memakai skala 0 sampai 100.`} />
      <Card className="max-w-4xl">
        <AssignmentForm
          courseId={course.id}
          sections={sections}
          uploadRules={rules}
          defaults={{
            sectionId: sections.find((s) => s.id === bab)?.id ?? sections[sections.length - 1]?.id ?? "",
            title: "",
            instructions: "",
            submissionType: "FILE_OR_TEXT",
            dueAt: wibDateTimeInput(due),
            allowLateSubmission: true,
            published: false,
            files: [],
          }}
        />
      </Card>
    </>
  );
}
