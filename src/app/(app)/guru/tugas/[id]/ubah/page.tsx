import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignmentForm } from "@/components/courses/assignment-forms";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherAssignment } from "@/lib/courses/assignments";
import { wibDateTimeInput } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { uploadRules } from "@/lib/storage/uploads";

export const metadata: Metadata = { title: "Ubah tugas" };

export default async function EditAssignmentPage({ params }: PageProps<"/guru/tugas/[id]/ubah">) {
  const user = await requireTeacher();
  const { id } = await params;
  const found = await getTeacherAssignment(id, user.teacherId);
  if (!found || found.course.semester.status === "ARCHIVED") notFound();
  const { assignment, course } = found;

  const [sections, rules] = await Promise.all([
    prisma.courseSection.findMany({ where: { courseId: course.id }, orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { id: true, title: true } }),
    uploadRules(),
  ]);

  return (
    <>
      <Link href={`/guru/tugas/${assignment.id}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {assignment.title}
      </Link>
      <PageHeader title="Ubah tugas" description="Perubahan tenggat langsung terlihat oleh siswa. Pengumpulan yang sudah masuk tidak berubah." />
      <Card className="max-w-4xl">
        <AssignmentForm
          courseId={course.id}
          sections={sections}
          uploadRules={rules}
          defaults={{
            id: assignment.id,
            sectionId: assignment.sectionId ?? "",
            title: assignment.title,
            instructions: assignment.instructions,
            submissionType: assignment.submissionType,
            dueAt: wibDateTimeInput(assignment.dueAt),
            allowLateSubmission: assignment.allowLateSubmission,
            published: assignment.status === "PUBLISHED",
            files: assignment.files.map((f) => ({ id: f.id, name: f.originalName, size: f.size })),
          }}
        />
      </Card>
    </>
  );
}
