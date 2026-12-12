import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssessmentForm } from "@/components/assessments/assessment-forms";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherAssessment } from "@/lib/courses/assessments";
import { wibDateTimeInput } from "@/lib/datetime";

export const metadata: Metadata = { title: "Ubah kuis" };

export default async function EditAssessmentPage({ params }: PageProps<"/guru/ujian/[id]/ubah">) {
  const user = await requireTeacher();
  const { id } = await params;
  const found = await getTeacherAssessment(id, user.teacherId);
  if (!found || found.course.semester.status === "ARCHIVED") notFound();
  const { assessment, course } = found;
  const started = assessment._count.attempts > 0;

  return (
    <>
      <Link href={`/guru/ujian/${assessment.id}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {assessment.title}
      </Link>
      <PageHeader title="Ubah pengaturan" description={`${course.subject.name} ${course.classGroup.name}`} />
      {started && (
        <Alert kind="info" className="mb-6 max-w-4xl">
          Siswa sudah mulai mengerjakan. Waktu buka dikunci, dan perubahan durasi hanya berlaku untuk pengerjaan berikutnya.
        </Alert>
      )}
      <Card className="max-w-4xl">
        <AssessmentForm
          courseId={course.id}
          examSlot={assessment.examSlot && assessment.examSlotId ? { id: assessment.examSlotId, name: assessment.examSlot.examPeriod.name } : undefined}
          defaults={{
            id: assessment.id,
            title: assessment.title,
            type: assessment.type,
            description: assessment.description ?? "",
            opensAt: wibDateTimeInput(assessment.opensAt),
            closesAt: wibDateTimeInput(assessment.closesAt),
            durationMinutes: assessment.durationMinutes,
            maxAttempts: assessment.maxAttempts,
            showResults: assessment.showResults,
            shuffleQuestions: assessment.shuffleQuestions,
            shuffleOptions: assessment.shuffleOptions,
            started,
          }}
        />
      </Card>
    </>
  );
}
