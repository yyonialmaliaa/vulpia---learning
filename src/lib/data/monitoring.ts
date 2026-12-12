import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getCourseStudentActivity, summarizeActivity } from "@/lib/data/activity";
import { getCourseStudentScores, summarizeScores } from "@/lib/data/scores";
import { addDays } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";

/** Pengumpulan dianggap terlambat dinilai kalau tenggatnya sudah lewat lebih dari sepekan */
export const GRADING_GRACE_DAYS = 7;

/** Gambaran tiap kelas di semester: kelengkapan isi, modul ajar, keaktifan siswa, nilai, dan ketepatan menilai */
export async function getCourseMonitoring(semesterId: string, where: Prisma.CourseWhereInput = {}, now = new Date()) {
  const teacherId = typeof where.teacherId === "string" ? where.teacherId : undefined;
  const [courses, activity, scores, grading] = await Promise.all([
    prisma.course.findMany({
      where: { ...where, semesterId, isArchived: false },
      orderBy: [{ classGroup: { gradeLevel: "asc" } }, { classGroup: { name: "asc" } }, { subject: { name: "asc" } }],
      select: {
        id: true,
        passingScore: true,
        teacherId: true,
        subject: { select: { code: true, name: true } },
        classGroup: { select: { id: true, name: true, gradeLevel: true } },
        teacher: { select: { user: { select: { name: true } } } },
        _count: {
          select: {
            sections: true,
            materials: { where: { status: "PUBLISHED" } },
            assignments: { where: { status: "PUBLISHED" } },
            assessments: { where: { status: "PUBLISHED" } },
          },
        },
        teachingModules: { orderBy: { updatedAt: "desc" }, take: 1, select: { id: true, status: true } },
      },
    }),
    getCourseStudentActivity(semesterId, { teacherId }),
    getCourseStudentScores(semesterId, { teacherId }),
    prisma.submission.groupBy({
      by: ["status"],
      where: { assignment: { course: { ...where, semesterId }, dueAt: { lt: addDays(now, -GRADING_GRACE_DAYS) } } },
      _count: { _all: true },
    }),
  ]);
  const backlogRows = await prisma.submission.findMany({
    where: { status: "SUBMITTED", assignment: { course: { ...where, semesterId }, dueAt: { lt: addDays(now, -GRADING_GRACE_DAYS) } } },
    select: { assignment: { select: { courseId: true } } },
  });
  const backlog = new Map<string, number>();
  for (const row of backlogRows) backlog.set(row.assignment.courseId, (backlog.get(row.assignment.courseId) ?? 0) + 1);

  const rows = courses.map((course) => {
    const act = summarizeActivity(activity.filter((a) => a.courseId === course.id));
    const sc = summarizeScores(
      scores.filter((s) => s.courseId === course.id),
      () => course.passingScore,
    );
    return {
      id: course.id,
      subject: course.subject,
      classGroup: course.classGroup,
      teacherId: course.teacherId,
      teacherName: course.teacher.user.name,
      passingScore: course.passingScore,
      sections: course._count.sections,
      materials: course._count.materials,
      assignments: course._count.assignments,
      quizzes: course._count.assessments,
      module: course.teachingModules[0]?.status ?? null,
      activity: act.rate,
      average: sc.average,
      mastery: sc.mastery,
      backlog: backlog.get(course.id) ?? 0,
    };
  });
  const handled = grading.filter((g) => g.status !== "SUBMITTED").reduce((s, g) => s + g._count._all, 0);
  const total = grading.reduce((s, g) => s + g._count._all, 0);
  return { rows, gradingRate: total ? (handled / total) * 100 : null };
}

export type MonitoringRow = Awaited<ReturnType<typeof getCourseMonitoring>>["rows"][number];
