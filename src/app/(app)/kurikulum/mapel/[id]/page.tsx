import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OutcomeList } from "@/components/curriculum/outcome-list";
import { SubjectForm } from "@/components/curriculum/subject-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { GRADE_LABEL } from "@/lib/admin/class-groups";
import { requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/period";
import { SUBJECT_GROUP } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/kurikulum/mapel/[id]">): Promise<Metadata> {
  const { id } = await params;
  const subject = await prisma.subject.findUnique({ where: { id }, select: { name: true } });
  return { title: subject?.name ?? "Mata Pelajaran" };
}

export default async function SubjectDetailPage({ params, searchParams }: PageProps<"/kurikulum/mapel/[id]">) {
  await requireRole("KURIKULUM");
  const { id } = await params;
  const { baru } = await searchParams;
  const semester = await getActiveSemester();

  const subject = await prisma.subject.findUnique({
    where: { id },
    select: {
      id: true,
      code: true,
      name: true,
      group: true,
      description: true,
      isActive: true,
      learningOutcomes: { orderBy: [{ order: "asc" }, { code: "asc" }], select: { id: true, code: true, phase: true, description: true } },
      curriculumItems: {
        orderBy: [{ gradeLevel: "asc" }],
        select: { id: true, gradeLevel: true, weeklyHours: true, passingScore: true, curriculum: { select: { name: true } }, major: { select: { code: true } } },
      },
      courses: {
        where: { semesterId: semester?.id ?? "" },
        orderBy: { classGroup: { name: "asc" } },
        select: { id: true, classGroup: { select: { name: true } }, teacher: { select: { user: { select: { name: true } } } } },
      },
    },
  });
  if (!subject) notFound();
  const { icon: Icon, tone } = subjectStyle(subject.code);

  return (
    <>
      <Link href="/kurikulum/mapel" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        Mata Pelajaran
      </Link>

      <div className="mb-6 flex items-center gap-4">
        <span className={cn("grid size-14 shrink-0 place-items-center rounded-2xl", CARD_TONES[tone].tile)}>
          <Icon className="size-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{subject.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Badge tone="outline">{subject.code}</Badge>
            <Badge tone="violet">{SUBJECT_GROUP[subject.group]}</Badge>
            {!subject.isActive && <Badge tone="slate">Nonaktif</Badge>}
          </div>
        </div>
      </div>

      {baru === "1" && (
        <Alert kind="success" className="mb-6">
          Mapel {subject.name} sudah ditambahkan. Lengkapi tujuan pembelajarannya, lalu masukkan ke struktur kurikulum.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <Card className="min-w-0 xl:col-span-7 xl:self-start">
          <CardHeader title="Tujuan pembelajaran" description={`${subject.learningOutcomes.length} TP, dipakai guru saat menyusun materi dan penilaian.`} />
          <OutcomeList subjectId={subject.id} outcomes={subject.learningOutcomes} />
        </Card>

        <div className="min-w-0 space-y-6 xl:col-span-5">
          <Card>
            <CardHeader title="Data mapel" />
            <SubjectForm
              subjectId={subject.id}
              defaults={{ code: subject.code, name: subject.name, group: subject.group, description: subject.description ?? "", isActive: subject.isActive }}
            />
          </Card>

          <Card>
            <CardHeader title="Struktur kurikulum" description="Tingkat dan jurusan yang memakai mapel ini." />
            {subject.curriculumItems.length === 0 ? (
              <p className="text-sm text-ink-muted">Belum masuk struktur kurikulum mana pun.</p>
            ) : (
              <ul className="space-y-2">
                {subject.curriculumItems.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl bg-canvas px-3.5 py-2.5 text-sm">
                    <span className="min-w-0">
                      <span className="block font-semibold">
                        Kelas {GRADE_LABEL[item.gradeLevel]} · {item.major?.code ?? "Semua jurusan"}
                      </span>
                      <span className="block wrap-break-word text-xs text-ink-muted">{item.curriculum.name}</span>
                    </span>
                    <span className="shrink-0 text-right text-xs text-ink-soft">
                      {item.weeklyHours} JP/pekan
                      <br />
                      KKTP {item.passingScore}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Kelas semester ini" description={`${subject.courses.length} kelas dari penugasan guru.`} />
            {subject.courses.length === 0 ? (
              <p className="text-sm text-ink-muted">Belum ada kelas untuk mapel ini.</p>
            ) : (
              <ul className="divide-y divide-line">
                {subject.courses.map((course) => (
                  <li key={course.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="font-semibold">{course.classGroup.name}</span>
                    <span className="wrap-break-word text-ink-soft">{course.teacher.user.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
