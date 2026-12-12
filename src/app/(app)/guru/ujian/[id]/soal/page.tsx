import { ArrowLeft, Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuestionPicker } from "@/components/assessments/assessment-forms";
import { Alert } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { Prisma } from "@/generated/prisma/client";
import { QUESTION_TYPE } from "@/lib/assessments";
import { requireTeacher } from "@/lib/auth/dal";
import { bankScope, getTeacherAssessment } from "@/lib/courses/assessments";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Ambil dari bank soal" };

const TYPES = Object.keys(QUESTION_TYPE) as (keyof typeof QUESTION_TYPE)[];

export default async function PickQuestionsPage({ params, searchParams }: PageProps<"/guru/ujian/[id]/soal">) {
  const user = await requireTeacher();
  const { id } = await params;
  const { q, jenis } = await searchParams;
  const found = await getTeacherAssessment(id, user.teacherId);
  if (!found || found.course.semester.status === "ARCHIVED") notFound();
  const { assessment, course } = found;
  const search = typeof q === "string" ? q.trim() : "";
  const type = TYPES.find((t) => t === jenis);

  const where: Prisma.QuestionWhereInput = {
    AND: [
      bankScope(user.teacherId, [course.subject.id]),
      { assessmentQuestions: { none: { assessmentId: assessment.id } } },
      type ? { type } : {},
      search ? { OR: [{ prompt: { contains: search, mode: "insensitive" } }, { topic: { contains: search, mode: "insensitive" } }] } : {},
    ],
  };
  const questions = await prisma.question.findMany({
    where,
    orderBy: [{ topic: "asc" }, { createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      type: true,
      prompt: true,
      topic: true,
      difficulty: true,
      defaultPoints: true,
      authorId: true,
      author: { select: { user: { select: { name: true } } } },
    },
  });
  const base = `/guru/ujian/${assessment.id}`;

  return (
    <>
      <Link href={`${base}?tab=soal`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {assessment.title}
      </Link>
      <PageHeader
        title="Ambil dari bank soal"
        description={`Soal ${course.subject.name} milikmu dan yang dibagikan guru lain. Soal yang sudah ada di kuis ini tidak ditampilkan.`}
        actions={
          <ButtonLink href={`/guru/ujian/bank/baru?mapel=${course.subject.id}&kuis=${assessment.id}`} variant="outline">
            <Plus aria-hidden />
            Tulis soal baru
          </ButtonLink>
        }
      />
      {assessment._count.attempts > 0 ? (
        <Alert kind="info">Siswa sudah mulai mengerjakan kuis ini, jadi soal tidak bisa ditambah lagi.</Alert>
      ) : (
        <>
          <Form action={`${base}/soal`} className="mb-5 flex flex-col gap-2 sm:flex-row">
            <div className="min-w-0 flex-1">
              <Input name="q" icon={Search} defaultValue={search} placeholder="Cari pertanyaan atau topik" aria-label="Cari soal" />
            </div>
            <div className="sm:w-52">
              <Select name="jenis" defaultValue={type ?? ""} aria-label="Jenis soal">
                <option value="">Semua jenis</option>
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {QUESTION_TYPE[t].label}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" variant="inverted" size="field">
              Cari
            </Button>
          </Form>
          {questions.length === 0 ? (
            <Card>
              <EmptyState
                pose={search || type ? "thinking" : "sleep"}
                title={search || type ? "Tidak ada soal yang cocok" : "Bank soal masih kosong"}
                description={search || type ? "Coba kata kunci lain." : `Tulis soal ${course.subject.name} pertamamu.`}
              />
            </Card>
          ) : (
            <QuestionPicker
              assessmentId={assessment.id}
              questions={questions.map((question) => ({
                id: question.id,
                type: question.type,
                prompt: question.prompt,
                topic: question.topic,
                difficulty: question.difficulty,
                points: question.defaultPoints,
                author: question.authorId === user.teacherId ? null : question.author.user.name,
              }))}
            />
          )}
        </>
      )}
    </>
  );
}
