import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuestionPreview } from "@/components/assessments/question-card";
import { DeleteQuestion, DuplicateQuestion, QuestionForm } from "@/components/assessments/question-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { GRADE_LABEL } from "@/lib/admin/class-groups";
import { DIFFICULTY, QUESTION_TYPE } from "@/lib/assessments";
import { requireTeacher } from "@/lib/auth/dal";
import { bankScope, getTeacherSubjects, questionLocked } from "@/lib/courses/assessments";
import { prisma } from "@/lib/prisma";
import { formatDecimal } from "@/lib/utils";

export const metadata: Metadata = { title: "Soal" };

export default async function QuestionPage({ params, searchParams }: PageProps<"/guru/ujian/bank/[id]">) {
  const user = await requireTeacher();
  const { id } = await params;
  const { disalin } = await searchParams;
  const subjects = await getTeacherSubjects(user.teacherId);
  const question = await prisma.question.findFirst({
    where: { AND: [{ id }, bankScope(user.teacherId, subjects.map((s) => s.id))] },
    select: {
      id: true,
      subjectId: true,
      authorId: true,
      type: true,
      prompt: true,
      explanation: true,
      topic: true,
      difficulty: true,
      gradeLevel: true,
      defaultPoints: true,
      isShared: true,
      subject: { select: { name: true } },
      author: { select: { user: { select: { name: true } } } },
      options: { orderBy: { order: "asc" }, select: { id: true, text: true, isCorrect: true } },
      assessmentQuestions: { select: { assessment: { select: { id: true, title: true, _count: { select: { attempts: true } } } } } },
    },
  });
  if (!question) notFound();
  const mine = question.authorId === user.teacherId;
  const locked = questionLocked(question);
  const usedIn = question.assessmentQuestions.map((aq) => aq.assessment);

  return (
    <>
      <Link href={`/guru/ujian/bank?mapel=${question.subjectId}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Bank Soal
      </Link>
      <PageHeader title={mine && !locked ? "Ubah soal" : "Soal"} description={`${question.subject.name}${mine ? "" : `, ditulis ${question.author.user.name}`}`} />
      {disalin === "1" && (
        <Alert kind="success" className="mb-6">
          Soal disalin jadi milikmu. Ubah sesuai kebutuhan lalu simpan.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="min-w-0 xl:col-span-8">
          {mine && !locked ? (
            <QuestionForm
              subjects={subjects}
              defaults={{
                id: question.id,
                subjectId: question.subjectId,
                type: question.type,
                prompt: question.prompt,
                options: question.type === "MULTIPLE_CHOICE" ? question.options.map((o) => o.text) : [],
                correct: question.options.findIndex((o) => o.isCorrect),
                explanation: question.explanation ?? "",
                topic: question.topic ?? "",
                difficulty: question.difficulty ?? "",
                gradeLevel: question.gradeLevel ? String(question.gradeLevel) : "",
                defaultPoints: question.defaultPoints,
                isShared: question.isShared,
              }}
            />
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-1.5">
                <Badge tone={question.type === "ESSAY" ? "peach" : "periwinkle"}>{QUESTION_TYPE[question.type].label}</Badge>
                {question.difficulty && <Badge tone={DIFFICULTY[question.difficulty].tone}>{DIFFICULTY[question.difficulty].label}</Badge>}
                {question.gradeLevel && <Badge tone="outline">Kelas {GRADE_LABEL[question.gradeLevel]}</Badge>}
                <Badge tone="slate">{formatDecimal(question.defaultPoints)} poin</Badge>
                {question.topic && <span className="text-xs text-ink-muted">{question.topic}</span>}
              </div>
              <QuestionPreview type={question.type} prompt={question.prompt} options={question.options} explanation={question.explanation} />
            </>
          )}
        </Card>

        <div className="min-w-0 space-y-6 xl:col-span-4">
          {(locked || !mine) && (
            <Card surface="bg-periwinkle-100">
              <CardHeader
                title={mine ? "Soal ini dikunci" : "Soal dari guru lain"}
                description={
                  mine
                    ? "Sudah dikerjakan siswa, jadi isinya tidak bisa diubah supaya nilai lama tetap sah. Duplikat untuk membuat versi baru."
                    : "Kamu bisa memakainya langsung di kuis. Kalau ingin mengubah isinya, duplikat dulu jadi soalmu sendiri."
                }
              />
              <DuplicateQuestion questionId={question.id} />
            </Card>
          )}
          <Card>
            <CardHeader title="Dipakai di" description={usedIn.length ? `${usedIn.length} kuis` : "Belum dipakai di kuis mana pun."} />
            {usedIn.length > 0 && (
              <ul className="space-y-1.5 text-sm">
                {usedIn.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2">
                    <span className="wrap-break-word">{a.title}</span>
                    {a._count.attempts > 0 && <span className="shrink-0 text-xs text-ink-muted">{a._count.attempts} pengerjaan</span>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {mine && usedIn.length === 0 && (
            <Card>
              <CardHeader title="Hapus soal" description="Hanya bisa selama soal belum dipakai di kuis." />
              <DeleteQuestion questionId={question.id} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
