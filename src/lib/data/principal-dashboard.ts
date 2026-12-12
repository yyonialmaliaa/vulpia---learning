import "server-only";
import { addDays, startOfWeek, startOfWibDay, wibDate } from "@/lib/datetime";
import { ACTIVITY_ALERT, activityByStudent, getCourseStudentActivity, getWeeklyActivity, summarizeActivity } from "@/lib/data/activity";
import { getActiveSemester } from "@/lib/data/period";
import { getCourseStudentScores, summarizeScores } from "@/lib/data/scores";
import { GRADING_GRACE_DAYS } from "@/lib/data/monitoring";
import { prisma } from "@/lib/prisma";

export async function getPrincipalDashboard() {
  const now = new Date();
  const today = wibDate(now);
  const semester = await getActiveSemester();
  if (!semester) return { status: "no-semester" as const };

  const weekAgoInstant = startOfWibDay(addDays(today, -7));

  const [
    studentCount,
    teacherCount,
    classGroupCount,
    weekly,
    activity,
    reports,
    announcements,
    courses,
    scores,
    materialsWeek,
    assignmentsWeek,
    grading,
  ] = await Promise.all([
    prisma.student.count({
      where: { status: "AKTIF", user: { isActive: true }, enrollments: { some: { academicYearId: semester.academicYearId } } },
    }),
    prisma.user.count({ where: { isActive: true, roles: { has: "GURU" } } }),
    prisma.classGroup.count({ where: { academicYearId: semester.academicYearId } }),
    getWeeklyActivity(semester.id),
    getCourseStudentActivity(semester.id),
    prisma.academicReport.findMany({
      where: { semesterId: semester.id, status: "SUBMITTED" },
      orderBy: { submittedAt: "asc" },
      select: { id: true, title: true, type: true, summary: true, submittedAt: true, createdBy: { select: { name: true } } },
    }),
    prisma.announcement.findMany({
      where: { scope: "SCHOOL", publishedAt: { lte: now } },
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
      take: 3,
      select: { id: true, title: true, content: true, isPinned: true, publishedAt: true, author: { select: { name: true } } },
    }),
    prisma.course.findMany({
      where: { semesterId: semester.id, isArchived: false },
      select: {
        id: true,
        passingScore: true,
        teacherId: true,
        classGroup: { select: { id: true, name: true, gradeLevel: true } },
        teacher: { select: { user: { select: { name: true } } } },
      },
      orderBy: [{ classGroup: { gradeLevel: "asc" } }, { classGroup: { name: "asc" } }],
    }),
    getCourseStudentScores(semester.id),
    prisma.material.groupBy({
      by: ["courseId"],
      where: { status: "PUBLISHED", publishedAt: { gte: weekAgoInstant }, course: { semesterId: semester.id } },
      _count: { _all: true },
    }),
    prisma.assignment.groupBy({
      by: ["courseId"],
      where: { status: "PUBLISHED", publishedAt: { gte: weekAgoInstant }, course: { semesterId: semester.id } },
      _count: { _all: true },
    }),
    prisma.$queryRaw<{ courseId: string; handled: bigint; total: bigint }[]>`
      SELECT a."courseId",
             COUNT(*) FILTER (WHERE s."status" <> 'SUBMITTED') AS handled,
             COUNT(*) AS total
      FROM "Submission" s
      JOIN "Assignment" a ON a."id" = s."assignmentId"
      JOIN "Course" c ON c."id" = a."courseId"
      WHERE c."semesterId" = ${semester.id} AND a."dueAt" < ${addDays(now, -GRADING_GRACE_DAYS)}
      GROUP BY a."courseId"`,
  ]);

  // Pekan berjalan belum lengkap, jadi tidak ikut tren supaya tidak terlihat anjlok
  const thisWeek = startOfWeek(today).getTime();
  const trend = weekly.filter((week) => week.week.getTime() < thisWeek);
  const lastTwo = trend.slice(-2);
  const passingOf = new Map(courses.map((c) => [c.id, c.passingScore]));
  const classGroups = [...new Map(courses.map((c) => [c.classGroup.id, c.classGroup])).values()];
  const perClass = classGroups.map((group) => {
    const ids = new Set(courses.filter((c) => c.classGroup.id === group.id).map((c) => c.id));
    const summary = summarizeScores(
      scores.filter((s) => ids.has(s.courseId)),
      (id) => passingOf.get(id) ?? 75,
    );
    return { name: group.name, average: summary.average, mastery: summary.mastery };
  });

  const countBy = (rows: { courseId: string; _count: { _all: number } }[]) => new Map(rows.map((r) => [r.courseId, r._count._all]));
  const materialsMap = countBy(materialsWeek);
  const assignmentsMap = countBy(assignmentsWeek);
  const gradingMap = new Map(grading.map((row) => [row.courseId, { handled: Number(row.handled), total: Number(row.total) }]));
  const teachers = new Map<string, { name: string; courses: number; materials: number; assignments: number; graded: number; submitted: number }>();
  for (const course of courses) {
    const entry = teachers.get(course.teacherId) ?? {
      name: course.teacher.user.name,
      courses: 0,
      materials: 0,
      assignments: 0,
      graded: 0,
      submitted: 0,
    };
    entry.courses++;
    entry.materials += materialsMap.get(course.id) ?? 0;
    entry.assignments += assignmentsMap.get(course.id) ?? 0;
    entry.graded += gradingMap.get(course.id)?.handled ?? 0;
    entry.submitted += gradingMap.get(course.id)?.total ?? 0;
    teachers.set(course.teacherId, entry);
  }
  const gradedRate = (t: { graded: number; submitted: number }) => (t.submitted ? t.graded / t.submitted : 1);
  const teacherActivity = [...teachers.values()].sort((a, b) => gradedRate(a) - gradedRate(b) || a.name.localeCompare(b.name));

  const studentActivity = activityByStudent(activity);
  const lowActivity = new Map(
    [...studentActivity]
      .filter(([, summary]) => summary.due >= 3 && summary.rate !== null && summary.rate < ACTIVITY_ALERT)
      .map(([id, summary]) => [id, summary.rate ?? 0]),
  );
  const belowPassing = new Map<string, number>();
  for (const score of scores) {
    if (score.average < (passingOf.get(score.courseId) ?? 75)) belowPassing.set(score.studentId, (belowPassing.get(score.studentId) ?? 0) + 1);
  }
  const flaggedIds = [...new Set([...lowActivity.keys(), ...[...belowPassing].filter(([, n]) => n >= 3).map(([id]) => id)])];
  const flaggedStudents = flaggedIds.length
    ? await prisma.student.findMany({
        where: { id: { in: flaggedIds } },
        select: {
          id: true,
          user: { select: { name: true } },
          enrollments: { where: { academicYearId: semester.academicYearId }, select: { classGroup: { select: { name: true } } } },
        },
      })
    : [];
  const attention = flaggedStudents
    .map((student) => ({
      id: student.id,
      name: student.user.name,
      className: student.enrollments[0]?.classGroup.name ?? "-",
      activity: lowActivity.get(student.id) ?? null,
      belowPassing: belowPassing.get(student.id) ?? 0,
    }))
    .sort((a, b) => (a.activity ?? 100) - (b.activity ?? 100) || b.belowPassing - a.belowPassing);

  return {
    status: "ok" as const,
    semester,
    studentCount,
    teacherCount,
    classGroupCount,
    courseCount: courses.length,
    activityRate: summarizeActivity(activity).rate,
    activityDelta: lastTwo.length === 2 && lastTwo[0].rate !== null && lastTwo[1].rate !== null ? lastTwo[1].rate - lastTwo[0].rate : null,
    trend,
    perClass,
    reports,
    announcements,
    teacherActivity,
    attention,
    activityAlert: ACTIVITY_ALERT,
    gradingGraceDays: GRADING_GRACE_DAYS,
  };
}
