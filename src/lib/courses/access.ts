import "server-only";
import { cache } from "react";
import type { CurrentUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

const courseSelect = {
  id: true,
  teacherId: true,
  classGroupId: true,
  passingScore: true,
  isArchived: true,
  subject: { select: { id: true, code: true, name: true } },
  classGroup: { select: { id: true, name: true, room: true, academicYearId: true, _count: { select: { enrollments: true } } } },
  teacher: { select: { user: { select: { name: true } } } },
  semester: { select: { id: true, type: true, status: true, academicYear: { select: { name: true } } } },
} as const;

/** Kelas yang diampu guru ini. Kelas guru lain tidak pernah dikembalikan. */
export const getTeacherCourse = cache(async (courseId: string, teacherId: string) => {
  return prisma.course.findFirst({ where: { id: courseId, teacherId }, select: courseSelect });
});

/** Kelas yang diikuti siswa lewat rombelnya di tahun ajaran kelas itu */
export const getStudentCourse = cache(async (courseId: string, studentId: string) => {
  const course = await prisma.course.findFirst({ where: { id: courseId, isArchived: false }, select: courseSelect });
  if (!course) return null;
  const enrolled = await prisma.classEnrollment.findFirst({
    where: { studentId, classGroupId: course.classGroupId, academicYearId: course.classGroup.academicYearId },
    select: { id: true },
  });
  return enrolled ? course : null;
});

/** Hak lihat isi kelas untuk unduhan file: guru pengampu, siswa peserta, kurikulum, dan kepala sekolah */
export async function canViewCourse(user: CurrentUser, courseId: string, { published }: { published: boolean }) {
  if (user.roles.includes("KURIKULUM") || user.roles.includes("KEPALA_SEKOLAH")) return true;
  if (user.teacherId && (await getTeacherCourse(courseId, user.teacherId))) return true;
  if (user.studentId && published && (await getStudentCourse(courseId, user.studentId))) return true;
  return false;
}
