import { Library, Plus } from "lucide-react";
import type { Metadata } from "next";
import { quizRowSelect, TeacherQuizList, toTeacherRow } from "@/components/assessments/assessment-lists";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import type { Prisma } from "@/generated/prisma/client";
import { requireTeacher } from "@/lib/auth/dal";
import { finalizeExpiredAttempts } from "@/lib/courses/assessments";
import { getActiveSemester } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Kuis & Ujian" };

const FILTERS = {
  buka: "Sedang dibuka",
  akan: "Akan datang",
  koreksi: "Perlu koreksi",
  selesai: "Sudah ditutup",
  draf: "Draf",
} as const;
type FilterKey = keyof typeof FILTERS;

function filterWhere(key: FilterKey, now: Date): Prisma.AssessmentWhereInput {
  switch (key) {
    case "buka":
      return { status: "PUBLISHED", opensAt: { lte: now }, closesAt: { gte: now } };
    case "akan":
      return { status: "PUBLISHED", opensAt: { gt: now } };
    case "koreksi":
      return { attempts: { some: { status: "SUBMITTED" } } };
    case "selesai":
      return { status: "PUBLISHED", closesAt: { lt: now } };
    case "draf":
      return { status: "DRAFT" };
  }
}

export default async function TeacherAssessmentsPage({ searchParams }: PageProps<"/guru/ujian">) {
  const user = await requireTeacher();
  const { filter } = await searchParams;
  const now = new Date();
  const semester = await getActiveSemester();
  const courses = await prisma.course.findMany({
    where: { teacherId: user.teacherId, semesterId: semester?.id ?? "", isArchived: false },
    select: { id: true, subject: { select: { name: true } }, classGroup: { select: { name: true, _count: { select: { enrollments: true } } } } },
  });
  const courseIds = courses.map((c) => c.id);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  await finalizeExpiredAttempts({ assessment: { courseId: { in: courseIds } } });

  const keys = Object.keys(FILTERS) as FilterKey[];
  const counts = await Promise.all(keys.map((k) => prisma.assessment.count({ where: { AND: [{ courseId: { in: courseIds } }, filterWhere(k, now)] } })));
  const requested = keys.find((k) => k === filter);
  const key: FilterKey = requested ?? (counts[keys.indexOf("koreksi")] > 0 ? "koreksi" : "buka");

  const assessments = await prisma.assessment.findMany({
    where: { AND: [{ courseId: { in: courseIds } }, filterWhere(key, now)] },
    orderBy: key === "akan" ? { opensAt: "asc" } : key === "buka" ? { closesAt: "asc" } : { closesAt: "desc" },
    take: 60,
    select: quizRowSelect,
  });

  return (
    <>
      <PageHeader
        title="Kuis & Ujian"
        description="Kuis dan ulangan di semua kelas yang kamu ampu."
        actions={
          <>
            <ButtonLink href="/guru/ujian/bank" variant="outline">
              <Library aria-hidden />
              Bank soal
            </ButtonLink>
            <ButtonLink href="/guru/ujian/baru">
              <Plus aria-hidden />
              Buat kuis
            </ButtonLink>
          </>
        }
      />
      <div className="mb-6">
        <FilterChips
          label="Saring kuis"
          surface="white"
          chips={keys.map((k, i) => ({ key: k, label: FILTERS[k], count: counts[i], href: `/guru/ujian?filter=${k}`, active: k === key }))}
        />
      </div>
      {assessments.length === 0 ? (
        <Card>
          <EmptyState
            pose={key === "koreksi" ? "cheer" : "sleep"}
            title={key === "koreksi" ? "Tidak ada yang perlu dikoreksi" : "Belum ada kuis di sini"}
            description={key === "buka" ? "Kuis yang sedang dibuka akan tampil di sini." : undefined}
          />
        </Card>
      ) : (
        <TeacherQuizList
          now={now}
          rows={assessments.map((a) => {
            const course = courseById.get(a.courseId);
            return toTeacherRow(a, course?.classGroup._count.enrollments ?? 0, course ? `${course.subject.name} · ${course.classGroup.name}` : undefined);
          })}
        />
      )}
    </>
  );
}
