import { ArrowLeft, ChevronRight, Plus, Search, Share2 } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { Input, Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import type { Prisma } from "@/generated/prisma/client";
import { GRADE_LABEL } from "@/lib/admin/class-groups";
import { DIFFICULTY, QUESTION_TYPE } from "@/lib/assessments";
import { requireTeacher } from "@/lib/auth/dal";
import { bankScope, getTeacherSubjects } from "@/lib/courses/assessments";
import { prisma } from "@/lib/prisma";
import { formatDecimal } from "@/lib/utils";

export const metadata: Metadata = { title: "Bank Soal" };

const TYPES = Object.keys(QUESTION_TYPE) as (keyof typeof QUESTION_TYPE)[];
const OWNERS = { semua: "Semua soal", saya: "Buatan saya", bersama: "Dari guru lain" } as const;
const NOTICE: Record<string, string> = {
  baru: "Soal tersimpan di bank soal.",
  ubah: "Perubahan soal tersimpan.",
  hapus: "Soal dihapus dari bank soal.",
};

export default async function QuestionBankPage({ searchParams }: PageProps<"/guru/ujian/bank">) {
  const user = await requireTeacher();
  const { mapel, q, jenis, milik, disimpan } = await searchParams;
  const subjects = await getTeacherSubjects(user.teacherId);
  const subject = subjects.find((s) => s.id === mapel) ?? subjects[0];
  const search = typeof q === "string" ? q.trim() : "";
  const type = TYPES.find((t) => t === jenis);
  const owner = typeof milik === "string" && milik in OWNERS ? (milik as keyof typeof OWNERS) : "semua";

  const header = (
    <>
      <Link href="/guru/ujian" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Kuis & Ujian
      </Link>
      <PageHeader
        title="Bank Soal"
        description="Kumpulan soal per mapel yang bisa dipakai ulang di banyak kuis. Soal yang kamu bagikan bisa dipakai guru lain di mapel yang sama."
        actions={
          subject && (
            <ButtonLink href={`/guru/ujian/bank/baru?mapel=${subject.id}`}>
              <Plus aria-hidden />
              Tambah soal
            </ButtonLink>
          )
        }
      />
    </>
  );
  if (!subject) {
    return (
      <>
        {header}
        <Card>
          <EmptyState title="Belum ada mapel" description="Bank soal tersedia setelah kurikulum menugaskanmu mengampu mata pelajaran." />
        </Card>
      </>
    );
  }

  const where: Prisma.QuestionWhereInput = {
    AND: [
      bankScope(user.teacherId, [subject.id]),
      owner === "saya" ? { authorId: user.teacherId } : owner === "bersama" ? { authorId: { not: user.teacherId } } : {},
      type ? { type } : {},
      search ? { OR: [{ prompt: { contains: search, mode: "insensitive" } }, { topic: { contains: search, mode: "insensitive" } }] } : {},
    ],
  };
  const [questions, total] = await Promise.all([
    prisma.question.findMany({
      where,
      orderBy: [{ topic: "asc" }, { createdAt: "desc" }],
      take: 80,
      select: {
        id: true,
        type: true,
        prompt: true,
        topic: true,
        difficulty: true,
        gradeLevel: true,
        defaultPoints: true,
        isShared: true,
        authorId: true,
        author: { select: { user: { select: { name: true } } } },
        _count: { select: { assessmentQuestions: true } },
      },
    }),
    prisma.question.count({ where }),
  ]);
  const params = (extra: Record<string, string>) =>
    new URLSearchParams({ mapel: subject.id, ...(search ? { q: search } : {}), ...(type ? { jenis: type } : {}), milik: owner, ...extra }).toString();

  return (
    <>
      {header}
      {typeof disimpan === "string" && NOTICE[disimpan] && (
        <Alert kind="success" className="mb-6">
          {NOTICE[disimpan]}
        </Alert>
      )}
      {subjects.length > 1 && (
        <div className="mb-4">
          <FilterChips
            label="Pilih mata pelajaran"
            surface="white"
            chips={subjects.map((s) => ({ key: s.id, label: s.name, href: `/guru/ujian/bank?mapel=${s.id}`, active: s.id === subject.id }))}
          />
        </div>
      )}
      <Form action="/guru/ujian/bank" className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="mapel" value={subject.id} />
        <input type="hidden" name="milik" value={owner} />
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
      <div className="mb-5">
        <FilterChips
          label="Pemilik soal"
          chips={(Object.keys(OWNERS) as (keyof typeof OWNERS)[]).map((k) => ({
            key: k,
            label: OWNERS[k],
            href: `/guru/ujian/bank?${params({ milik: k })}`,
            active: k === owner,
          }))}
        />
      </div>

      {questions.length === 0 ? (
        <Card>
          <EmptyState
            pose={search || type || owner !== "semua" ? "thinking" : "sleep"}
            title={search || type || owner !== "semua" ? "Tidak ada soal yang cocok" : `Belum ada soal ${subject.name}`}
            description={
              search || type || owner !== "semua" ? "Coba ubah pencarian atau saringan." : "Tulis soal pertama, nanti bisa dipakai di kuis mana saja."
            }
          />
        </Card>
      ) : (
        <>
          <p className="mb-3 text-sm text-ink-muted">
            {total > questions.length ? `Menampilkan ${questions.length} dari ${total} soal. Persempit pencarian untuk melihat yang lain.` : `${total} soal`}
          </p>
          <ul className="space-y-2">
            {questions.map((question) => {
              const mine = question.authorId === user.teacherId;
              return (
                <li key={question.id} id={`soal-${question.id}`} className="scroll-mt-24">
                  <Link
                    href={`/guru/ujian/bank/${question.id}`}
                    className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200 sm:p-5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={question.type === "ESSAY" ? "peach" : "periwinkle"}>{QUESTION_TYPE[question.type].label}</Badge>
                        {question.difficulty && <Badge tone={DIFFICULTY[question.difficulty].tone}>{DIFFICULTY[question.difficulty].label}</Badge>}
                        {question.gradeLevel && <Badge tone="outline">Kelas {GRADE_LABEL[question.gradeLevel]}</Badge>}
                        {mine && question.isShared && (
                          <Badge tone="violet">
                            <Share2 aria-hidden />
                            Dibagikan
                          </Badge>
                        )}
                        {question.topic && <span className="text-xs text-ink-muted">{question.topic}</span>}
                      </span>
                      <span className="mt-2 block wrap-break-word text-sm whitespace-pre-line">{question.prompt}</span>
                      <span className="mt-1.5 block text-xs text-ink-muted">
                        {formatDecimal(question.defaultPoints)} poin
                        {question._count.assessmentQuestions > 0 && ` · dipakai di ${question._count.assessmentQuestions} kuis`}
                        {!mine && ` · dari ${question.author.user.name}`}
                      </span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
