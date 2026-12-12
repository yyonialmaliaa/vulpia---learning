import "server-only";
import { activityByStudent, getCourseStudentActivity } from "@/lib/data/activity";
import { getActiveSemester } from "@/lib/data/period";
import { getCourseStudentScores } from "@/lib/data/scores";
import { prisma } from "@/lib/prisma";

/** Rombel tempat guru ini menjadi wali kelas di tahun ajaran semester aktif */
export async function getHomeroomGroups(teacherId: string) {
  const semester = await getActiveSemester();
  if (!semester) return { semester: null, groups: [] };
  const groups = await prisma.classGroup.findMany({
    where: { homeroomTeacherId: teacherId, academicYearId: semester.academicYearId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, room: true, major: { select: { name: true } } },
  });
  return { semester, groups };
}

/** Ringkasan satu rombel: siswa, nilai dan keaktifan per siswa, serta status nilai akhir tiap mapel */
export async function getHomeroomOverview(groupId: string, semesterId: string, academicYearId: string) {
  const [enrollments, courses, activity, scores] = await Promise.all([
    prisma.classEnrollment.findMany({
      where: { classGroupId: groupId, academicYearId },
      orderBy: { student: { user: { name: "asc" } } },
      select: { student: { select: { id: true, status: true, user: { select: { name: true, nomorInduk: true } } } } },
    }),
    prisma.course.findMany({
      where: { classGroupId: groupId, semesterId, isArchived: false },
      orderBy: { subject: { name: "asc" } },
      select: {
        id: true,
        passingScore: true,
        subject: { select: { name: true } },
        teacher: { select: { user: { select: { name: true } } } },
        finalGrades: { select: { studentId: true, score: true, status: true } },
      },
    }),
    getCourseStudentActivity(semesterId),
    getCourseStudentScores(semesterId),
  ]);
  const courseIds = new Set(courses.map((c) => c.id));
  const activityOf = activityByStudent(activity.filter((a) => courseIds.has(a.courseId)));
  const passing = new Map(courses.map((c) => [c.id, c.passingScore]));

  const students = enrollments.map(({ student }) => {
    const own = scores.filter((s) => s.studentId === student.id && courseIds.has(s.courseId));
    const average = own.length ? own.reduce((sum, s) => sum + s.average, 0) / own.length : null;
    return {
      id: student.id,
      name: student.user.name,
      nis: student.user.nomorInduk,
      status: student.status,
      average,
      below: own.filter((s) => s.average < (passing.get(s.courseId) ?? 75)).length,
      activity: activityOf.get(student.id)?.rate ?? null,
      finals: courses.filter((c) => c.finalGrades.some((f) => f.studentId === student.id && f.status === "FINALIZED")).length,
    };
  });
  const subjects = courses.map((c) => ({
    id: c.id,
    name: c.subject.name,
    teacher: c.teacher.user.name,
    finalized: c.finalGrades.filter((f) => f.status === "FINALIZED").length,
    drafts: c.finalGrades.filter((f) => f.status === "DRAFT").length,
  }));
  return { students, subjects, courseCount: courses.length };
}
