import "server-only";
import type { ReviewStatus } from "@/generated/prisma/enums";
import { wibDate } from "@/lib/datetime";
import { ACTIVITY_ALERT, getCourseStudentActivity, summarizeActivity } from "@/lib/data/activity";
import { findScheduleClashes } from "@/lib/curriculum/schedule";
import { getActiveSemester } from "@/lib/data/period";
import { getCourseStudentScores, summarizeScores } from "@/lib/data/scores";
import { prisma } from "@/lib/prisma";

export async function getCurriculumDashboard() {
  const now = new Date();
  const today = wibDate(now);
  const semester = await getActiveSemester();
  if (!semester) return { status: "no-semester" as const };

  const [courses, events, examPeriod, modulesToReview, modulesToReviewCount, activity, scores] = await Promise.all([
    prisma.course.findMany({
      where: { semesterId: semester.id, isArchived: false },
      select: {
        id: true,
        passingScore: true,
        teacherId: true,
        classGroup: { select: { id: true, name: true, gradeLevel: true } },
        subject: { select: { code: true, name: true } },
        teacher: { select: { user: { select: { name: true } } } },
        sections: { select: { _count: { select: { materials: { where: { status: "PUBLISHED" } } } } } },
        teachingModules: { select: { status: true }, orderBy: { createdAt: "desc" }, take: 1 },
        scheduleSlots: { select: { dayOfWeek: true, startTime: true, endTime: true, room: true } },
      },
      orderBy: [{ classGroup: { gradeLevel: "asc" } }, { classGroup: { name: "asc" } }],
    }),
    prisma.academicEvent.findMany({
      where: { endDate: { gte: today } },
      orderBy: { startDate: "asc" },
      take: 4,
      select: { id: true, title: true, type: true, startDate: true, endDate: true },
    }),
    prisma.examPeriod.findFirst({
      where: { semesterId: semester.id, endDate: { gte: today } },
      orderBy: { startDate: "asc" },
      select: {
        name: true,
        startDate: true,
        endDate: true,
        _count: { select: { slots: true } },
        slots: { where: { assessment: { is: { status: "PUBLISHED" } } }, select: { id: true } },
      },
    }),
    prisma.teachingModule.findMany({
      where: { status: "SUBMITTED", course: { semesterId: semester.id } },
      orderBy: { createdAt: "asc" },
      take: 4,
      select: {
        id: true,
        title: true,
        createdAt: true,
        teacher: { select: { user: { select: { name: true } } } },
      },
    }),
    prisma.teachingModule.count({ where: { status: "SUBMITTED", course: { semesterId: semester.id } } }),
    getCourseStudentActivity(semester.id),
    getCourseStudentScores(semester.id),
  ]);

  const passingOf = new Map(courses.map((c) => [c.id, c.passingScore]));
  const rows = courses.map((course) => {
    return {
      id: course.id,
      classGroupId: course.classGroup.id,
      className: course.classGroup.name,
      subject: course.subject.name,
      code: course.subject.code,
      teacher: course.teacher.user.name,
      materialsComplete: course.sections.length > 0 && course.sections.every((s) => s._count.materials > 0),
      moduleStatus: (course.teachingModules[0]?.status ?? null) as ReviewStatus | null,
      activity: summarizeActivity(activity.filter((a) => a.courseId === course.id)).rate,
    };
  });

  const classGroups = [...new Map(courses.map((c) => [c.classGroup.id, c.classGroup])).values()];
  const perClass = classGroups.map((group) => {
    const groupRows = rows.filter((r) => r.classGroupId === group.id);
    const groupCourseIds = new Set(groupRows.map((r) => r.id));
    const summary = summarizeScores(
      scores.filter((s) => groupCourseIds.has(s.courseId)),
      (id) => passingOf.get(id) ?? 75,
    );
    return {
      id: group.id,
      name: group.name,
      courses: groupRows.length,
      materialsComplete: groupRows.filter((r) => r.materialsComplete).length,
      modulesIn: groupRows.filter((r) => r.moduleStatus !== null).length,
      activity: summarizeActivity(activity.filter((a) => groupCourseIds.has(a.courseId))).rate,
      average: summary.average,
      mastery: summary.mastery,
    };
  });

  const attention = rows
    .map((row) => {
      const reasons: string[] = [];
      if (!row.materialsComplete) reasons.push("Materi belum lengkap");
      if (row.moduleStatus === null) reasons.push("Modul ajar belum ada");
      if (row.moduleStatus === "NEEDS_REVISION") reasons.push("Modul ajar perlu revisi");
      if (row.activity !== null && row.activity < ACTIVITY_ALERT) reasons.push("Keaktifan siswa rendah");
      return { ...row, reasons };
    })
    .filter((row) => row.reasons.length > 0)
    .sort((a, b) => b.reasons.length - a.reasons.length);

  const clashes = findScheduleClashes(
    courses.flatMap((c) =>
      c.scheduleSlots.map((slot) => ({ ...slot, courseId: c.id, teacherId: c.teacherId, classGroupId: c.classGroup.id })),
    ),
  );

  const overall = summarizeScores(scores, (id) => passingOf.get(id) ?? 75);

  return {
    status: "ok" as const,
    semester,
    subjectCount: new Set(rows.map((r) => r.code)).size,
    courseCount: rows.length,
    classCount: classGroups.length,
    modulesIn: rows.filter((r) => r.moduleStatus !== null).length,
    modulesToReviewCount,
    modulesToReview,
    activity: summarizeActivity(activity).rate,
    average: overall.average,
    mastery: overall.mastery,
    perClass,
    attention,
    slotCount: courses.reduce((sum, c) => sum + c.scheduleSlots.length, 0),
    clashes: clashes.map((c) => ({
      kind: c.kind,
      day: c.a.dayOfWeek,
      time: c.a.startTime,
      first: rows.find((r) => r.id === c.a.courseId),
      second: rows.find((r) => r.id === c.b.courseId),
    })),
    events,
    examPeriod: examPeriod
      ? {
          name: examPeriod.name,
          startDate: examPeriod.startDate,
          endDate: examPeriod.endDate,
          slots: examPeriod._count.slots,
          prepared: examPeriod.slots.length,
        }
      : null,
  };
}
