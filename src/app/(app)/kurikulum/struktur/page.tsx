import type { Metadata } from "next";
import Link from "next/link";
import { GradingPolicyForm } from "@/components/curriculum/grading-policy-form";
import { AddStructureItem, StructureItemActions } from "@/components/curriculum/structure-controls";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { GRADE_LABEL, GRADES } from "@/lib/admin/class-groups";
import { requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/period";
import { getWeights } from "@/lib/grades";
import { prisma } from "@/lib/prisma";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Struktur Kurikulum" };

export default async function CurriculumStructurePage({ searchParams }: PageProps<"/kurikulum/struktur">) {
  await requireRole("KURIKULUM");
  const semester = await getActiveSemester();
  const params = await searchParams;

  const curricula = await prisma.curriculum.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      academicYears: {
        orderBy: { startDate: "desc" },
        take: 3,
        select: { name: true },
      },
    },
  });
  const curriculum = curricula.find((c) => c.id === params.kurikulum) ?? curricula[0];
  if (!curriculum) {
    return (
      <>
        <PageHeader title="Struktur Kurikulum" />
        <Card>
          <EmptyState title="Belum ada kurikulum" description="Kurikulum dipilih admin saat membuka tahun ajaran. Setelah itu struktur mapelnya bisa disusun di sini." />
        </Card>
      </>
    );
  }
  const grade = GRADES.find((g) => String(g) === params.tingkat) ?? 10;

  const [items, majors, subjects] = await Promise.all([
    prisma.curriculumSubject.findMany({
      where: { curriculumId: curriculum.id, gradeLevel: grade },
      orderBy: { subject: { name: "asc" } },
      select: {
        id: true,
        subjectId: true,
        majorId: true,
        weeklyHours: true,
        passingScore: true,
        subject: { select: { code: true, name: true, group: true } },
      },
    }),
    prisma.major.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
      select: { id: true, code: true, name: true },
    }),
    prisma.subject.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true },
    }),
  ]);
  const common = items.filter((i) => i.majorId === null);
  const commonHours = common.reduce((sum, i) => sum + i.weeklyHours, 0);
  const sections = [
    {
      key: "semua",
      title: "Semua jurusan",
      description: "Berlaku di setiap rombel kelas ini.",
      list: common,
    },
    ...majors.map((m) => ({
      key: m.id,
      title: `${m.code} · ${m.name}`,
      description: "Mapel khusus jurusan.",
      list: items.filter((i) => i.majorId === m.id),
    })),
  ];
  const usedSubjects = new Set(common.map((i) => i.subjectId));
  const href = (changes: Record<string, string>) =>
    `/kurikulum/struktur?${new URLSearchParams({ kurikulum: curriculum.id, tingkat: String(grade), ...changes })}`;

  return (
    <>
      <PageHeader
        title="Struktur Kurikulum"
        description="Mapel wajib per tingkat dan jurusan, beserta alokasi JP dan KKTP. Struktur ini jadi dasar penugasan guru dan pengecekan jadwal."
      />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Pilih tingkat" className="flex gap-2">
          {GRADES.map((g) => {
            const active = g === grade;
            return (
              <Link
                key={g}
                href={href({ tingkat: String(g) })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-sm font-medium transition",
                  active ? "bg-ink text-white" : "bg-white text-ink-soft shadow-card hover:bg-primary-50 hover:text-primary-700",
                )}
              >
                Kelas {GRADE_LABEL[g]}
              </Link>
            );
          })}
        </nav>
        <p className="text-sm text-ink-soft">
          {curriculum.name}
          {curriculum.academicYears.length > 0 && ` · dipakai ${curriculum.academicYears.map((y) => y.name).join(", ")}`}
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-8">
          {sections.map((section) => {
            const hours = section.list.reduce((sum, i) => sum + i.weeklyHours, 0);
            return (
              <Card key={section.key}>
                <CardHeader
                  title={section.title}
                  description={section.description}
                  action={
                    <Badge tone="violet" className="tabular-nums">
                      {section.key === "semua" ? `${hours} JP` : `${hours} + ${commonHours} = ${hours + commonHours} JP`}
                    </Badge>
                  }
                />
                {section.list.length === 0 ? (
                  <p className="rounded-2xl bg-canvas p-4 text-sm text-ink-muted">Belum ada mapel di bagian ini.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {section.list.map((item) => {
                      const { icon: Icon, tone } = subjectStyle(item.subject.code);
                      return (
                        <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                          <span className={cn("grid size-10 shrink-0 place-items-center rounded-2xl", CARD_TONES[tone].tile)}>
                            <Icon className="size-[18px]" aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block wrap-break-word font-display font-bold">{item.subject.name}</span>
                            <span className="block text-xs text-ink-muted">
                              {item.weeklyHours} JP per pekan · KKTP {item.passingScore}
                            </span>
                          </span>
                          <StructureItemActions
                            key={`${item.id}:${item.weeklyHours}:${item.passingScore}`}
                            id={item.id}
                            name={item.subject.name}
                            weeklyHours={item.weeklyHours}
                            passingScore={item.passingScore}
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-4">
          <Card>
            <CardHeader title="Tambah mapel" description={`Ke struktur kelas ${GRADE_LABEL[grade]}.`} />
            <AddStructureItem
              key={grade}
              curriculumId={curriculum.id}
              gradeLevel={grade}
              majors={majors.map((m) => ({ id: m.id, label: m.code }))}
              subjects={subjects.filter((s) => !usedSubjects.has(s.id)).map((s) => ({ id: s.id, label: `${s.name} (${s.code})` }))}
            />
          </Card>
          {semester && (
            <Card>
              <CardHeader title="Bobot nilai akhir" description={`Tahun ajaran ${semester.academicYear.name}. Dipakai guru saat menghitung nilai akhir.`} />
              <GradingPolicyForm academicYearId={semester.academicYearId} defaults={await getWeights(semester.academicYearId)} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
