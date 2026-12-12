import type { Metadata } from "next";
import { CourseTile } from "@/components/dashboard/course-tile";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { requireTeacher } from "@/lib/auth/dal";
import { semesterLabel } from "@/lib/data/period";
import { PERIOD_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Kelas Saya" };

export default async function TeacherCoursesPage({ searchParams }: PageProps<"/guru/kelas">) {
  const user = await requireTeacher();
  const params = await searchParams;
  const semesters = await prisma.semester.findMany({
    where: { OR: [{ status: "ACTIVE" }, { status: "PLANNED", courses: { some: { teacherId: user.teacherId } } }] },
    orderBy: { startDate: "asc" },
    select: { id: true, type: true, status: true, academicYear: { select: { name: true } } },
  });
  const semester = semesters.find((s) => s.id === params.semester) ?? semesters.find((s) => s.status === "ACTIVE") ?? semesters[0];

  const courses = semester
    ? await prisma.course.findMany({
        where: { teacherId: user.teacherId, semesterId: semester.id, isArchived: false },
        orderBy: [{ classGroup: { gradeLevel: "asc" } }, { classGroup: { name: "asc" } }, { subject: { name: "asc" } }],
        select: {
          id: true,
          subject: { select: { code: true, name: true } },
          classGroup: { select: { name: true, _count: { select: { enrollments: true } } } },
          _count: {
            select: {
              materials: { where: { status: "PUBLISHED" } },
              assignments: { where: { status: "PUBLISHED" } },
              sections: true,
            },
          },
        },
      })
    : [];

  return (
    <>
      <PageHeader title="Kelas Saya" description="Kelas yang kamu ampu sesuai penugasan dari Waka Kurikulum. Buka kelas untuk mengatur materi, tugas, dan kuis." />
      {semesters.length > 1 && (
        <div className="mb-6">
          <FilterChips
            label="Pilih semester"
            surface="white"
            chips={semesters.map((s) => ({ key: s.id, label: semesterLabel(s), href: `/guru/kelas?semester=${s.id}`, active: s.id === semester?.id, badge: PERIOD_STATUS[s.status].label }))}
          />
        </div>
      )}
      {courses.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada kelas" description="Kelas akan muncul setelah Waka Kurikulum menugaskanmu mengajar." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => (
            <CourseTile
              key={course.id}
              href={`/guru/kelas/${course.id}`}
              code={course.subject.code}
              chip={course.classGroup.name}
              title={course.subject.name}
              meta={[`${course.classGroup._count.enrollments} siswa`, `${course._count.sections} bab`, `${course._count.materials} materi`]}
              footer={`${course._count.assignments} tugas terbit`}
            />
          ))}
        </div>
      )}
    </>
  );
}
