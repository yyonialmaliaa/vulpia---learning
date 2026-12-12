import type { Metadata } from "next";
import { CourseTile } from "@/components/dashboard/course-tile";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentCourses } from "@/lib/courses/student";
import { semesterLabel } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";
import { percent } from "@/lib/utils";

export const metadata: Metadata = { title: "Kelas Saya" };

export default async function StudentCoursesPage() {
  const user = await requireStudent();
  const { semester, classGroup, courses } = await getStudentCourses(user.studentId);

  const completed = courses.length
    ? await prisma.materialProgress.findMany({
        where: { studentId: user.studentId, completedAt: { not: null }, material: { status: "PUBLISHED", courseId: { in: courses.map((c) => c.id) } } },
        select: { material: { select: { courseId: true } } },
      })
    : [];
  const doneBy = new Map<string, number>();
  for (const row of completed) doneBy.set(row.material.courseId, (doneBy.get(row.material.courseId) ?? 0) + 1);

  return (
    <>
      <PageHeader
        title="Kelas Saya"
        description={classGroup && semester ? `${classGroup.name} · ${semesterLabel(semester)}` : "Semua mata pelajaran semester ini."}
      />
      {courses.length === 0 ? (
        <Card>
          <EmptyState
            title={classGroup ? "Belum ada kelas" : "Kamu belum masuk rombel"}
            description={classGroup ? "Kelas muncul setelah guru pengampu ditetapkan." : "Hubungi wali kelas atau admin sekolah."}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => {
            const done = doneBy.get(course.id) ?? 0;
            return (
              <CourseTile
                key={course.id}
                href={`/siswa/kelas/${course.id}`}
                code={course.subject.code}
                chip={`${Math.round(percent(done, course._count.materials))}% selesai`}
                title={course.subject.name}
                subtitle={course.teacher.user.name}
                meta={[`${course._count.materials} materi`, `${done} sudah selesai`]}
                actionLabel="Masuk kelas"
              />
            );
          })}
        </div>
      )}
    </>
  );
}
