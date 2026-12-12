import type { Metadata } from "next";
import { TimetablePage } from "@/components/pages/timetable-page";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentCourses } from "@/lib/courses/student";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Jadwal" };

export default async function StudentSchedulePage({ searchParams }: PageProps<"/siswa/jadwal">) {
  const user = await requireStudent();
  const { courses } = await getStudentCourses(user.studentId);
  const rows = await prisma.course.findMany({
    where: { id: { in: courses.map((c) => c.id) } },
    select: {
      id: true,
      subject: { select: { code: true, name: true } },
      teacher: { select: { user: { select: { name: true } } } },
      scheduleSlots: { select: { id: true, dayOfWeek: true, startTime: true, endTime: true, room: true } },
    },
  });
  return (
    <TimetablePage
      role="SISWA"
      query={await searchParams}
      courses={rows.map((c) => ({ id: c.id, code: c.subject.code, subject: c.subject.name, detail: c.teacher.user.name, slots: c.scheduleSlots }))}
    />
  );
}
