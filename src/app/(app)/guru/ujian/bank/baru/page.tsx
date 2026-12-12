import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuestionForm } from "@/components/assessments/question-form";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherAssessment, getTeacherSubjects } from "@/lib/courses/assessments";

export const metadata: Metadata = { title: "Tambah soal" };

export default async function NewQuestionPage({ searchParams }: PageProps<"/guru/ujian/bank/baru">) {
  const user = await requireTeacher();
  const { mapel, kuis } = await searchParams;
  const subjects = await getTeacherSubjects(user.teacherId);
  const target = typeof kuis === "string" ? await getTeacherAssessment(kuis, user.teacherId) : null;
  if (kuis && (!target || target.assessment._count.attempts > 0)) notFound();
  const subjectId = target?.course.subject.id ?? subjects.find((s) => s.id === mapel)?.id ?? subjects[0]?.id;
  const back = target ? { href: `/guru/ujian/${target.assessment.id}?tab=soal`, label: target.assessment.title } : { href: `/guru/ujian/bank?mapel=${subjectId ?? ""}`, label: "Bank Soal" };

  return (
    <>
      <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {back.label}
      </Link>
      <PageHeader
        title="Tambah soal"
        description={target ? `Soal disimpan ke bank soal ${target.course.subject.name} lalu langsung masuk ke kuis ini.` : "Soal disimpan ke bank soal dan bisa dipakai di kuis mana saja."}
      />
      {subjectId ? (
        <Card className="max-w-4xl">
          <QuestionForm
            subjects={subjects}
            assessmentId={target?.assessment.id}
            defaults={{
              subjectId,
              type: "MULTIPLE_CHOICE",
              prompt: "",
              options: ["", "", "", ""],
              correct: -1,
              explanation: "",
              topic: "",
              difficulty: "",
              gradeLevel: "",
              defaultPoints: 10,
              isShared: false,
            }}
          />
        </Card>
      ) : (
        <Card>
          <EmptyState title="Belum ada mapel" description="Bank soal tersedia setelah kurikulum menugaskanmu mengampu mata pelajaran." />
        </Card>
      )}
    </>
  );
}
