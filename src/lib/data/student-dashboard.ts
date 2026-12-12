import "server-only";
import { addDays } from "@/lib/datetime";
import { getCourseStudentActivity, summarizeActivity } from "@/lib/data/activity";
import { getActiveSemester } from "@/lib/data/period";
import { getCourseStudentScores } from "@/lib/data/scores";
import { buildWeek, sameDay } from "@/lib/data/week";
import { prisma } from "@/lib/prisma";

export type DeadlineItem = {
  id: string;
  kind: "tugas" | "kuis";
  title: string;
  subject: string;
  teacher: string;
  /** Tenggat tugas, jam tutup kuis yang sedang dibuka, atau jam buka kuis yang akan datang */
  at: Date;
  opensLater: boolean;
  overdue: boolean;
  revision: boolean;
  durationMinutes?: number;
};

export async function getStudentDashboard(studentId: string) {
  const now = new Date();
  const semester = await getActiveSemester();
  if (!semester) return { status: "no-semester" as const };

  const enrollment = await prisma.classEnrollment.findFirst({
    where: { studentId, academicYearId: semester.academicYearId },
    select: {
      classGroup: {
        select: { id: true, name: true, homeroomTeacher: { select: { user: { select: { name: true } } } } },
      },
    },
  });
  if (!enrollment) return { status: "no-class" as const, semester };
  const classGroup = enrollment.classGroup;

  const courses = await prisma.course.findMany({
    where: { semesterId: semester.id, classGroupId: classGroup.id, isArchived: false },
    select: {
      id: true,
      passingScore: true,
      subject: { select: { code: true, name: true, group: true } },
      teacher: { select: { user: { select: { name: true } } } },
      scheduleSlots: { select: { dayOfWeek: true, startTime: true, endTime: true, room: true } },
      _count: { select: { materials: { where: { status: "PUBLISHED" } } } },
    },
    orderBy: { subject: { name: "asc" } },
  });
  const courseIds = courses.map((c) => c.id);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const subjectOf = (courseId: string) => courseById.get(courseId)?.subject.name ?? "";
  const teacherOf = (courseId: string) => courseById.get(courseId)?.teacher.user.name ?? "";
  const passingOf = (courseId: string) => courseById.get(courseId)?.passingScore ?? 75;

  const [progress, assignments, quizzes, lastOpened, activity, gradedSubmissions, gradedAttempts, announcements, scores] =
    await Promise.all([
      prisma.materialProgress.findMany({
        where: { studentId, material: { courseId: { in: courseIds }, status: "PUBLISHED" } },
        select: { completedAt: true, lastOpenedAt: true, material: { select: { courseId: true } } },
      }),
      prisma.assignment.findMany({
        where: {
          courseId: { in: courseIds },
          status: "PUBLISHED",
          dueAt: { gte: addDays(now, -7) },
          submissions: { none: { studentId, status: { in: ["SUBMITTED", "GRADED"] } } },
        },
        select: {
          id: true,
          title: true,
          dueAt: true,
          courseId: true,
          submissions: { where: { studentId }, select: { status: true } },
        },
        orderBy: { dueAt: "asc" },
        take: 8,
      }),
      prisma.assessment.findMany({
        where: { courseId: { in: courseIds }, status: "PUBLISHED", closesAt: { gte: now }, attempts: { none: { studentId } } },
        select: { id: true, title: true, opensAt: true, closesAt: true, durationMinutes: true, courseId: true },
        orderBy: { opensAt: "asc" },
        take: 6,
      }),
      prisma.materialProgress.findFirst({
        where: { studentId, completedAt: null, material: { courseId: { in: courseIds }, status: "PUBLISHED" } },
        orderBy: { lastOpenedAt: "desc" },
        select: {
          lastOpenedAt: true,
          material: { select: { id: true, title: true, courseId: true, section: { select: { title: true } } } },
        },
      }),
      getCourseStudentActivity(semester.id, { studentId }),
      prisma.submission.findMany({
        where: { studentId, status: "GRADED", score: { not: null }, assignment: { courseId: { in: courseIds } } },
        orderBy: { gradedAt: "desc" },
        take: 5,
        select: { id: true, score: true, gradedAt: true, assignment: { select: { id: true, title: true, courseId: true } } },
      }),
      prisma.assessmentAttempt.findMany({
        where: {
          studentId,
          status: "GRADED",
          assessment: {
            courseId: { in: courseIds },
            OR: [{ showResults: "IMMEDIATELY" }, { resultsReleasedAt: { lte: now } }],
          },
        },
        orderBy: { submittedAt: "desc" },
        take: 5,
        select: { id: true, totalScore: true, submittedAt: true, assessment: { select: { id: true, title: true, courseId: true } } },
      }),
      prisma.announcement.findMany({
        where: {
          publishedAt: { lte: now },
          OR: [
            { scope: "SCHOOL", OR: [{ audienceRoles: { isEmpty: true } }, { audienceRoles: { has: "SISWA" } }] },
            { scope: "COURSE", courseId: { in: courseIds } },
          ],
        },
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
        take: 3,
        select: {
          id: true,
          title: true,
          content: true,
          isPinned: true,
          publishedAt: true,
          author: { select: { name: true } },
          course: { select: { subject: { select: { name: true } } } },
        },
      }),
      getCourseStudentScores(semester.id, { studentId, releasedOnly: true }),
    ]);

  const completedByCourse = new Map<string, number>();
  const lastOpenedByCourse = new Map<string, Date>();
  for (const row of progress) {
    const courseId = row.material.courseId;
    if (row.completedAt) completedByCourse.set(courseId, (completedByCourse.get(courseId) ?? 0) + 1);
    const last = lastOpenedByCourse.get(courseId);
    if (!last || row.lastOpenedAt > last) lastOpenedByCourse.set(courseId, row.lastOpenedAt);
  }
  const completedCount = progress.filter((row) => row.completedAt).length;
  const totalMaterials = courses.reduce((sum, c) => sum + c._count.materials, 0);

  const deadlines: DeadlineItem[] = [
    ...assignments.map((a) => ({
      id: a.id,
      kind: "tugas" as const,
      title: a.title,
      subject: subjectOf(a.courseId),
      teacher: teacherOf(a.courseId),
      at: a.dueAt,
      opensLater: false,
      overdue: a.dueAt < now,
      revision: a.submissions[0]?.status === "REVISION_REQUESTED",
    })),
    ...quizzes.map((q) => ({
      id: q.id,
      kind: "kuis" as const,
      title: q.title,
      subject: subjectOf(q.courseId),
      teacher: teacherOf(q.courseId),
      at: q.opensAt > now ? q.opensAt : q.closesAt,
      opensLater: q.opensAt > now,
      overdue: false,
      revision: false,
      durationMinutes: q.durationMinutes,
    })),
  ].sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.at.getTime() - b.at.getTime());

  const slots = courses.flatMap((c) => c.scheduleSlots.map((slot) => ({ ...slot, courseId: c.id, code: c.subject.code })));
  const week = await buildWeek(
    slots,
    (slot, date) => ({
      key: `${slot.courseId}-${date.getTime()}-${slot.startTime}`,
      code: slot.code,
      startTime: slot.startTime,
      endTime: slot.endTime,
      title: subjectOf(slot.courseId),
      subtitle: teacherOf(slot.courseId),
      room: slot.room,
    }),
    (date) => [
      ...(assignments.some((a) => sameDay(a.dueAt, date)) ? (["deadline"] as const) : []),
      ...(quizzes.some((q) => sameDay(q.opensAt, date)) ? (["exam"] as const) : []),
    ],
    now,
  );

  const recentGrades = [
    ...gradedSubmissions.map((s) => ({
      id: s.id,
      kind: "Tugas",
      title: s.assignment.title,
      subject: subjectOf(s.assignment.courseId),
      score: s.score ?? 0,
      passing: passingOf(s.assignment.courseId),
      at: s.gradedAt ?? now,
    })),
    ...gradedAttempts.map((a) => ({
      id: a.id,
      kind: "Kuis",
      title: a.assessment.title,
      subject: subjectOf(a.assessment.courseId),
      score: a.totalScore ?? 0,
      passing: passingOf(a.assessment.courseId),
      at: a.submittedAt ?? now,
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 5);

  const scoreByCourse = new Map(scores.map((s) => [s.courseId, s.average]));
  const gradedCount = scores.reduce((sum, s) => sum + s.count, 0);
  const overallAverage = scores.length ? scores.reduce((sum, s) => sum + s.average, 0) / scores.length : null;

  return {
    status: "ok" as const,
    semester,
    classGroup: { name: classGroup.name, homeroom: classGroup.homeroomTeacher?.user.name ?? null },
    courses: courses.map((c) => ({
      id: c.id,
      code: c.subject.code,
      subject: c.subject.name,
      group: c.subject.group,
      teacher: c.teacher.user.name,
      materials: c._count.materials,
      completed: completedByCourse.get(c.id) ?? 0,
      average: scoreByCourse.get(c.id) ?? null,
      lastOpenedAt: lastOpenedByCourse.get(c.id) ?? null,
    })),
    materials: { total: totalMaterials, completed: completedCount },
    continueLearning: lastOpened
      ? {
          materialId: lastOpened.material.id,
          courseId: lastOpened.material.courseId,
          title: lastOpened.material.title,
          section: lastOpened.material.section?.title ?? null,
          subject: subjectOf(lastOpened.material.courseId),
          code: courseById.get(lastOpened.material.courseId)?.subject.code ?? "",
          teacher: teacherOf(lastOpened.material.courseId),
          lastOpenedAt: lastOpened.lastOpenedAt,
        }
      : null,
    deadlines,
    pendingAssignments: assignments.filter((a) => a.dueAt >= now).length,
    week,
    activity: summarizeActivity(activity),
    recentGrades,
    average: overallAverage,
    gradedCount,
    announcements,
  };
}
