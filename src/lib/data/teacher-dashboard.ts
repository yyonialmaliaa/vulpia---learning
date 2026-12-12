import "server-only";
import { addDays, startOfWibDay } from "@/lib/datetime";
import { ACTIVITY_ALERT, activityByStudent, getCourseStudentActivity, summarizeActivity } from "@/lib/data/activity";
import { getActiveSemester } from "@/lib/data/period";
import { getCourseStudentScores, summarizeScores } from "@/lib/data/scores";
import { buildWeek, displayWeek, sameDay } from "@/lib/data/week";
import { prisma } from "@/lib/prisma";

const clockNow = (now: Date) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(now);

export async function getTeacherDashboard(teacherId: string) {
  const now = new Date();
  const semester = await getActiveSemester();
  if (!semester) return { status: "no-semester" as const };

  const courses = await prisma.course.findMany({
    where: { teacherId, semesterId: semester.id, isArchived: false },
    select: {
      id: true,
      passingScore: true,
      subject: { select: { code: true, name: true } },
      classGroup: { select: { id: true, name: true, _count: { select: { enrollments: true } } } },
      scheduleSlots: { select: { id: true, dayOfWeek: true, startTime: true, endTime: true, room: true } },
      _count: { select: { materials: { where: { status: "PUBLISHED" } } } },
    },
    orderBy: [{ classGroup: { gradeLevel: "asc" } }, { classGroup: { name: "asc" } }, { subject: { name: "asc" } }],
  });
  const courseIds = courses.map((c) => c.id);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const shownWeek = displayWeek(now);

  const [pending, recentAssignments, notes, scores, activity, weekAssignments] = await Promise.all([
    prisma.submission.groupBy({
      by: ["assignmentId"],
      where: { status: "SUBMITTED", assignment: { courseId: { in: courseIds } } },
      _count: { _all: true },
    }),
    prisma.assignment.findMany({
      where: { courseId: { in: courseIds }, status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      take: 4,
      select: { id: true, title: true, dueAt: true, courseId: true, _count: { select: { submissions: true } } },
    }),
    prisma.evaluationNote.findMany({
      where: { teacherId },
      orderBy: [{ acknowledgedAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }],
      take: 3,
      select: {
        id: true,
        category: true,
        content: true,
        createdAt: true,
        acknowledgedAt: true,
        authorRole: true,
        author: { select: { name: true } },
        course: { select: { subject: { select: { name: true } }, classGroup: { select: { name: true } } } },
      },
    }),
    getCourseStudentScores(semester.id, { teacherId }),
    getCourseStudentActivity(semester.id, { teacherId }),
    prisma.assignment.findMany({
      where: {
        courseId: { in: courseIds },
        status: "PUBLISHED",
        dueAt: { gte: startOfWibDay(shownWeek.monday), lt: startOfWibDay(addDays(shownWeek.monday, 6)) },
      },
      select: { dueAt: true },
    }),
  ]);
  const dueDates = weekAssignments.map((a) => a.dueAt);

  const pendingAssignments = pending.length
    ? await prisma.assignment.findMany({
        where: { id: { in: pending.map((p) => p.assignmentId) } },
        select: { id: true, title: true, dueAt: true, courseId: true },
      })
    : [];
  const pendingCount = new Map(pending.map((p) => [p.assignmentId, p._count._all]));
  const toGrade = pendingAssignments
    .map((a) => ({ ...a, count: pendingCount.get(a.id) ?? 0 }))
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());

  const lowActivity = [...activityByStudent(activity)]
    .filter(([, summary]) => summary.due >= 3 && summary.rate !== null && summary.rate < ACTIVITY_ALERT)
    .sort(([, a], [, b]) => (a.rate ?? 0) - (b.rate ?? 0));
  const lowStudents = lowActivity.length
    ? await prisma.student.findMany({
        where: { id: { in: lowActivity.slice(0, 5).map(([id]) => id) } },
        select: {
          id: true,
          user: { select: { name: true } },
          enrollments: { where: { academicYearId: semester.academicYearId }, select: { classGroup: { select: { name: true } } } },
        },
      })
    : [];
  const studentById = new Map(lowStudents.map((s) => [s.id, s]));

  const clock = clockNow(now);
  const allSlots = courses.flatMap((c) => c.scheduleSlots.map((slot) => ({ ...slot, courseId: c.id })));
  const week = await buildWeek(
    allSlots,
    (slot, date) => {
      const course = courseById.get(slot.courseId);
      return {
        key: `${slot.id}-${date.getTime()}`,
        courseId: slot.courseId,
        code: course?.subject.code ?? "",
        startTime: slot.startTime,
        endTime: slot.endTime,
        title: course?.subject.name ?? "",
        subtitle: course?.classGroup.name ?? "",
        room: slot.room,
      };
    },
    (date) => (dueDates.some((due) => sameDay(due, date)) ? ["deadline"] : []),
    now,
  );

  const passingOf = (courseId: string) => courseById.get(courseId)?.passingScore ?? 75;
  const overall = summarizeScores(scores, passingOf);

  return {
    status: "ok" as const,
    semester,
    courses: courses.map((c) => {
      const summary = summarizeScores(
        scores.filter((s) => s.courseId === c.id),
        () => c.passingScore,
      );
      return {
        id: c.id,
        code: c.subject.code,
        subject: c.subject.name,
        className: c.classGroup.name,
        students: c.classGroup._count.enrollments,
        materials: c._count.materials,
        average: summary.average,
        mastery: summary.mastery,
        activity: summarizeActivity(activity.filter((a) => a.courseId === c.id)).rate,
      };
    }),
    classGroupCount: new Set(courses.map((c) => c.classGroup.id)).size,
    subjectCount: new Set(courses.map((c) => c.subject.code)).size,
    toGrade: toGrade.map((a) => ({
      id: a.id,
      title: a.title,
      dueAt: a.dueAt,
      count: a.count,
      subject: courseById.get(a.courseId)?.subject.name ?? "",
      className: courseById.get(a.courseId)?.classGroup.name ?? "",
    })),
    pendingTotal: toGrade.reduce((sum, a) => sum + a.count, 0),
    recentAssignments: recentAssignments.map((a) => ({
      id: a.id,
      title: a.title,
      dueAt: a.dueAt,
      submitted: a._count.submissions,
      students: courseById.get(a.courseId)?.classGroup._count.enrollments ?? 0,
      className: courseById.get(a.courseId)?.classGroup.name ?? "",
    })),
    activity: summarizeActivity(activity),
    lowActivity: {
      total: lowActivity.length,
      students: lowActivity.slice(0, 5).map(([id, summary]) => ({
        id,
        name: studentById.get(id)?.user.name ?? "",
        className: studentById.get(id)?.enrollments[0]?.classGroup.name ?? "-",
        rate: summary.rate ?? 0,
        missed: summary.missed,
        late: summary.late,
      })),
    },
    average: overall.average,
    mastery: overall.mastery,
    notes,
    week,
    weeklyMeetings: allSlots.length,
    nextClass: findNextClass(week.days, week.initial, clock),
  };
}

/** Pertemuan berikutnya yang belum selesai, mulai dari hari yang dipilih di pekan tampil */
function findNextClass(days: Awaited<ReturnType<typeof buildWeek>>["days"], start: number, clock: string) {
  for (let i = start; i < days.length; i++) {
    const day = days[i];
    const entry = day.entries.find((e) => !day.today || e.endTime > clock);
    if (entry) {
      return { day: day.today ? "Hari ini" : `${day.short} ${day.date}`, entry, live: day.today && entry.startTime <= clock };
    }
  }
  return null;
}
