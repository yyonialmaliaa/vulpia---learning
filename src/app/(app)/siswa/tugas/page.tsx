import type { Metadata } from "next";
import { StudentTaskList } from "@/components/courses/student-task-list";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { taskState } from "@/lib/assignments";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentCourses } from "@/lib/courses/student";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Tugas" };

const FILTERS = { belum: "Belum dikerjakan", terkumpul: "Terkumpul", dinilai: "Dinilai", semua: "Semua" } as const;
type FilterKey = keyof typeof FILTERS;

export default async function StudentTasksPage({ searchParams }: PageProps<"/siswa/tugas">) {
  const user = await requireStudent();
  const { filter } = await searchParams;
  const key: FilterKey = typeof filter === "string" && filter in FILTERS ? (filter as FilterKey) : "belum";
  const { courses } = await getStudentCourses(user.studentId);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const now = new Date();

  const assignments = await prisma.assignment.findMany({
    where: { courseId: { in: courses.map((c) => c.id) }, status: "PUBLISHED" },
    orderBy: { dueAt: "asc" },
    select: {
      id: true,
      courseId: true,
      title: true,
      dueAt: true,
      submissions: { where: { studentId: user.studentId }, select: { status: true, isLate: true, score: true } },
    },
  });
  const rows = assignments.map((a) => ({
    id: a.id,
    title: a.title,
    dueAt: a.dueAt,
    courseLabel: courseById.get(a.courseId)?.subject.name,
    submission: a.submissions[0] ?? null,
  }));
  const groups: Record<FilterKey, typeof rows> = {
    belum: rows.filter((r) => ["belum", "revisi", "lewat"].includes(taskState(r.dueAt, r.submission, now).key)),
    terkumpul: rows.filter((r) => r.submission?.status === "SUBMITTED"),
    dinilai: rows.filter((r) => r.submission?.status === "GRADED").reverse(),
    semua: [...rows].reverse(),
  };

  return (
    <>
      <PageHeader title="Tugas" description="Tugas dari semua kelasmu. Kerjakan yang paling dekat tenggatnya lebih dulu." />
      <div className="mb-6">
        <FilterChips
          label="Saring tugas"
          surface="white"
          chips={(Object.keys(FILTERS) as FilterKey[]).map((k) => ({
            key: k,
            label: FILTERS[k],
            count: groups[k].length,
            href: `/siswa/tugas?filter=${k}`,
            active: k === key,
          }))}
        />
      </div>
      {groups[key].length === 0 ? (
        <Card>
          <EmptyState
            pose={key === "belum" ? "cheer" : "sleep"}
            title={key === "belum" ? "Tidak ada tugas yang menunggu" : "Belum ada tugas di sini"}
            description={key === "belum" ? "Semua tugas sudah kamu kumpulkan. Mantap!" : undefined}
          />
        </Card>
      ) : (
        <StudentTaskList rows={groups[key]} now={now} />
      )}
    </>
  );
}
