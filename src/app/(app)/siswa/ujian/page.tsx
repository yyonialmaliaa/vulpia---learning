import type { Metadata } from "next";
import { StudentQuizList } from "@/components/assessments/assessment-lists";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { quizState } from "@/lib/assessments";
import { requireStudent } from "@/lib/auth/dal";
import { finalizeExpiredAttempts } from "@/lib/courses/assessments";
import { getStudentCourses } from "@/lib/courses/student";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Kuis & Ujian" };

const FILTERS = { aktif: "Perlu dikerjakan", selesai: "Selesai" } as const;
type FilterKey = keyof typeof FILTERS;
const ACTIVE = ["akan", "buka", "berlangsung"];

export default async function StudentAssessmentsPage({ searchParams }: PageProps<"/siswa/ujian">) {
  const user = await requireStudent();
  const { filter } = await searchParams;
  const key: FilterKey = filter === "selesai" ? "selesai" : "aktif";
  await finalizeExpiredAttempts({ studentId: user.studentId });
  const { courses } = await getStudentCourses(user.studentId);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const now = new Date();

  const assessments = await prisma.assessment.findMany({
    where: { courseId: { in: courses.map((c) => c.id) }, status: "PUBLISHED" },
    orderBy: { opensAt: "asc" },
    select: {
      id: true,
      courseId: true,
      title: true,
      type: true,
      opensAt: true,
      closesAt: true,
      durationMinutes: true,
      showResults: true,
      resultsReleasedAt: true,
      attempts: { where: { studentId: user.studentId }, select: { status: true, totalScore: true, deadlineAt: true } },
    },
  });
  const rows = assessments.map((a) => ({ ...a, courseLabel: courseById.get(a.courseId)?.subject.name, state: quizState(a, a.attempts, now) }));
  const groups: Record<FilterKey, typeof rows> = {
    aktif: rows
      .filter((r) => ACTIVE.includes(r.state.key))
      .sort(
        (a, b) =>
          Number(b.state.key === "berlangsung") - Number(a.state.key === "berlangsung") || Number(b.state.key === "buka") - Number(a.state.key === "buka"),
      ),
    selesai: rows.filter((r) => !ACTIVE.includes(r.state.key)).reverse(),
  };

  return (
    <>
      <PageHeader title="Kuis & Ujian" description="Kuis dan ulangan dari semua kelasmu. Kerjakan selagi masih dibuka." />
      <div className="mb-6">
        <FilterChips
          label="Saring kuis"
          surface="white"
          chips={(Object.keys(FILTERS) as FilterKey[]).map((k) => ({
            key: k,
            label: FILTERS[k],
            count: groups[k].length,
            href: `/siswa/ujian?filter=${k}`,
            active: k === key,
          }))}
        />
      </div>
      {groups[key].length === 0 ? (
        <Card>
          <EmptyState
            pose={key === "aktif" ? "cheer" : "sleep"}
            title={key === "aktif" ? "Tidak ada kuis yang menunggu" : "Belum ada kuis yang selesai"}
            description={key === "aktif" ? "Kuis baru akan muncul di sini begitu gurumu menerbitkannya." : undefined}
          />
        </Card>
      ) : (
        <StudentQuizList rows={groups[key]} now={now} />
      )}
    </>
  );
}
