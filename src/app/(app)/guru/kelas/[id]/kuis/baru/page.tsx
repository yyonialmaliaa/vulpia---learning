import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssessmentForm } from "@/components/assessments/assessment-forms";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { ASSESSMENT_TYPE } from "@/lib/assessments";
import { addDays, startOfWibDay, wibDateTimeInput } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Buat kuis" };

export default async function NewAssessmentPage({ params, searchParams }: PageProps<"/guru/kelas/[id]/kuis/baru">) {
  const user = await requireTeacher();
  const { id } = await params;
  const { slot: slotId } = await searchParams;
  const course = await getTeacherCourse(id, user.teacherId);
  if (!course || course.semester.status === "ARCHIVED") notFound();
  const slot =
    typeof slotId === "string"
      ? await prisma.examSlot.findFirst({
          where: { id: slotId, courseId: course.id, assessment: null },
          select: { id: true, startsAt: true, endsAt: true, examPeriod: { select: { name: true, type: true } } },
        })
      : null;
  if (slotId && !slot) notFound();

  // Bawaan: dibuka besok 07.00 WIB, ditutup dua hari setelahnya pukul 23.59
  const tomorrow = startOfWibDay(addDays(new Date(), 1));
  const opensAt = new Date(tomorrow.getTime() + 7 * 60 * 60_000);
  const closesAt = new Date(startOfWibDay(addDays(tomorrow, 2)).getTime() + (23 * 60 + 59) * 60_000);

  return (
    <>
      <Link href={`/guru/kelas/${course.id}?tab=kuis`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {course.subject.name} {course.classGroup.name}
      </Link>
      <PageHeader
        title={slot ? `Siapkan soal ${ASSESSMENT_TYPE[slot.examPeriod.type].short}` : "Buat kuis"}
        description={`Atur jadwal dan aturannya dulu, lalu pilih soal dari bank soal ${course.subject.name}.`}
      />
      <Card className="max-w-4xl">
        <AssessmentForm
          courseId={course.id}
          examSlot={slot ? { id: slot.id, name: slot.examPeriod.name } : undefined}
          defaults={{
            title: slot ? `${ASSESSMENT_TYPE[slot.examPeriod.type].short} ${course.subject.name}` : "",
            type: slot ? slot.examPeriod.type : "QUIZ",
            description: "",
            opensAt: wibDateTimeInput(slot ? slot.startsAt : opensAt),
            closesAt: wibDateTimeInput(slot ? slot.endsAt : closesAt),
            durationMinutes: slot ? Math.min(300, Math.round((slot.endsAt.getTime() - slot.startsAt.getTime()) / 60_000)) : 30,
            maxAttempts: 1,
            showResults: slot ? "MANUAL" : "AFTER_CLOSE",
            shuffleQuestions: true,
            shuffleOptions: true,
            started: false,
          }}
        />
      </Card>
    </>
  );
}
