import type { Metadata } from "next";
import { TimetablePage } from "@/components/pages/timetable-page";
import { requireTeacher } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Jadwal Mengajar" };

export default async function TeacherSchedulePage({ searchParams }: PageProps<"/guru/jadwal">) {
  const user = await requireTeacher();
  const semester = await getActiveSemester();
  const rows = await prisma.course.findMany({
    where: { teacherId: user.teacherId, semesterId: semester?.id ?? "", isArchived: false },
    select: {
      id: true,
      subject: { select: { code: true, name: true } },
      classGroup: { select: { name: true } },
      scheduleSlots: { select: { id: true, dayOfWeek: true, startTime: true, endTime: true, room: true } },
    },
  });
  return (
    <TimetablePage
      role="GURU"
      query={await searchParams}
      courses={rows.map((c) => ({ id: c.id, code: c.subject.code, subject: c.subject.name, detail: c.classGroup.name, slots: c.scheduleSlots }))}
    />
  );
}
