import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { TeacherAssignmentList } from "@/components/courses/teacher-assignments-tab";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import type { Prisma } from "@/generated/prisma/client";
import { requireTeacher } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Tugas" };

const FILTERS = {
  dinilai: { label: "Perlu dinilai", where: { status: "PUBLISHED", submissions: { some: { status: "SUBMITTED" } } } },
  berjalan: { label: "Masih berjalan", where: { status: "PUBLISHED" } },
  lewat: { label: "Tenggat lewat", where: { status: "PUBLISHED" } },
  draf: { label: "Draf", where: { status: "DRAFT" } },
} satisfies Record<string, { label: string; where: Prisma.AssignmentWhereInput }>;
type FilterKey = keyof typeof FILTERS;

export default async function TeacherAssignmentsPage({ searchParams }: PageProps<"/guru/tugas">) {
  const user = await requireTeacher();
  const { filter } = await searchParams;
  const key: FilterKey = typeof filter === "string" && filter in FILTERS ? (filter as FilterKey) : "dinilai";
  const now = new Date();
  const semester = await getActiveSemester();

  const courses = await prisma.course.findMany({
    where: { teacherId: user.teacherId, semesterId: semester?.id ?? "", isArchived: false },
    select: { id: true, subject: { select: { name: true } }, classGroup: { select: { name: true, _count: { select: { enrollments: true } } } } },
  });
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const dueFilter: Prisma.AssignmentWhereInput = key === "berjalan" ? { dueAt: { gte: now } } : key === "lewat" ? { dueAt: { lt: now } } : {};

  const assignments = await prisma.assignment.findMany({
    where: { AND: [{ courseId: { in: courses.map((c) => c.id) } }, FILTERS[key].where, dueFilter] },
    orderBy: key === "berjalan" ? { dueAt: "asc" } : { dueAt: "desc" },
    take: 60,
    select: { id: true, courseId: true, title: true, status: true, dueAt: true, submissions: { select: { status: true } } },
  });

  return (
    <>
      <PageHeader
        title="Tugas"
        description="Tugas di semua kelas yang kamu ampu."
        actions={
          <ButtonLink href="/guru/tugas/baru">
            <Plus aria-hidden />
            Buat tugas
          </ButtonLink>
        }
      />
      <div className="mb-6">
        <FilterChips
          label="Saring tugas"
          surface="white"
          chips={(Object.keys(FILTERS) as FilterKey[]).map((k) => ({ key: k, label: FILTERS[k].label, href: `/guru/tugas?filter=${k}`, active: k === key }))}
        />
      </div>
      {assignments.length === 0 ? (
        <Card>
          <EmptyState
            pose={key === "dinilai" ? "cheer" : "sleep"}
            title={key === "dinilai" ? "Tidak ada antrean penilaian" : "Belum ada tugas di sini"}
            description={key === "dinilai" ? "Semua pekerjaan yang masuk sudah kamu nilai." : undefined}
          />
        </Card>
      ) : (
        <TeacherAssignmentList
          now={now}
          rows={assignments.map((a) => {
            const course = courseById.get(a.courseId);
            return {
              id: a.id,
              title: a.title,
              status: a.status,
              dueAt: a.dueAt,
              courseLabel: course ? `${course.subject.name} · ${course.classGroup.name}` : undefined,
              students: course?.classGroup._count.enrollments ?? 0,
              submitted: a.submissions.length,
              waiting: a.submissions.filter((s) => s.status === "SUBMITTED").length,
            };
          })}
        />
      )}
    </>
  );
}
