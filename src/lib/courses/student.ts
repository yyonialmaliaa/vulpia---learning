import "server-only";
import { cache } from "react";
import { getActiveSemester } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";

/** Rombel siswa di semester aktif beserta kelas-kelasnya */
export const getStudentCourses = cache(async (studentId: string) => {
  const semester = await getActiveSemester();
  if (!semester) return { semester: null, classGroup: null, courses: [] };
  const enrollment = await prisma.classEnrollment.findFirst({
    where: { studentId, academicYearId: semester.academicYearId },
    select: { classGroup: { select: { id: true, name: true } } },
  });
  if (!enrollment) return { semester, classGroup: null, courses: [] };

  const courses = await prisma.course.findMany({
    where: { semesterId: semester.id, classGroupId: enrollment.classGroup.id, isArchived: false },
    orderBy: { subject: { name: "asc" } },
    select: {
      id: true,
      subject: { select: { code: true, name: true, group: true } },
      teacher: { select: { user: { select: { name: true } } } },
      _count: { select: { materials: { where: { status: "PUBLISHED" } } } },
    },
  });
  return { semester, classGroup: enrollment.classGroup, courses };
});
