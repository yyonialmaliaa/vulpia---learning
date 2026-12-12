import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/** Di bawah angka ini siswa atau kelas dianggap kurang rajin */
export const ACTIVITY_ALERT = 75;

export type ActivityCount = { due: number; onTime: number; late: number };
export type CourseStudentActivity = ActivityCount & { courseId: string; studentId: string };

/**
 * Keaktifan diukur dari tugas dan kuis yang tenggatnya sudah lewat: tugas dikumpulkan tepat waktu
 * dan kuis yang dikerjakan dihitung "tepat waktu". Presensi harian dicatat di aplikasi absen sekolah.
 */
function activitySource(semesterId: string, filter: Prisma.Sql) {
  const now = new Date();
  return Prisma.sql`
    FROM (
      SELECT a."id", a."courseId", 'tugas' AS kind, a."dueAt" AS due_at
      FROM "Assignment" a
      WHERE a."status" = 'PUBLISHED' AND a."dueAt" < ${now}
      UNION ALL
      SELECT q."id", q."courseId", 'kuis' AS kind, q."closesAt" AS due_at
      FROM "Assessment" q
      WHERE q."status" = 'PUBLISHED' AND q."closesAt" < ${now}
    ) i
    JOIN "Course" c ON c."id" = i."courseId"
    JOIN "Semester" sm ON sm."id" = c."semesterId"
    JOIN "ClassEnrollment" e ON e."classGroupId" = c."classGroupId" AND e."academicYearId" = sm."academicYearId"
    LEFT JOIN "Submission" sub ON i.kind = 'tugas' AND sub."assignmentId" = i."id" AND sub."studentId" = e."studentId"
    LEFT JOIN LATERAL (
      SELECT true AS done FROM "AssessmentAttempt" t
      WHERE i.kind = 'kuis' AND t."assessmentId" = i."id" AND t."studentId" = e."studentId" AND (t."submittedAt" IS NOT NULL OR t."deadlineAt" < ${now})
      LIMIT 1
    ) att ON true
    WHERE c."semesterId" = ${semesterId} AND NOT c."isArchived" ${filter}`;
}

const counts = Prisma.sql`
  COUNT(*) AS due,
  COUNT(*) FILTER (WHERE (sub."id" IS NOT NULL AND NOT sub."isLate") OR att.done) AS on_time,
  COUNT(*) FILTER (WHERE sub."isLate") AS late`;

type CountRow = { due: bigint; on_time: bigint; late: bigint };
const toCount = (row: CountRow): ActivityCount => ({ due: Number(row.due), onTime: Number(row.on_time), late: Number(row.late) });

export async function getCourseStudentActivity(
  semesterId: string,
  options: { teacherId?: string; studentId?: string } = {},
): Promise<CourseStudentActivity[]> {
  const filter = Prisma.sql`${options.teacherId ? Prisma.sql`AND c."teacherId" = ${options.teacherId}` : Prisma.empty} ${
    options.studentId ? Prisma.sql`AND e."studentId" = ${options.studentId}` : Prisma.empty
  }`;
  const rows = await prisma.$queryRaw<(CountRow & { courseId: string; studentId: string })[]>`
    SELECT i."courseId", e."studentId", ${counts}
    ${activitySource(semesterId, filter)}
    GROUP BY i."courseId", e."studentId"`;
  return rows.map((row) => ({ courseId: row.courseId, studentId: row.studentId, ...toCount(row) }));
}

/** Per pekan tenggat (Senin, WIB) untuk grafik tren */
export async function getWeeklyActivity(semesterId: string) {
  const rows = await prisma.$queryRaw<(CountRow & { week: Date })[]>`
    SELECT date_trunc('week', (i.due_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta')::date AS week, ${counts}
    ${activitySource(semesterId, Prisma.empty)}
    GROUP BY 1 ORDER BY 1`;
  return rows.map((row) => ({ week: row.week, ...summarizeActivity([toCount(row)]) }));
}

export function summarizeActivity(rows: ActivityCount[]) {
  const due = rows.reduce((sum, r) => sum + r.due, 0);
  const onTime = rows.reduce((sum, r) => sum + r.onTime, 0);
  const late = rows.reduce((sum, r) => sum + r.late, 0);
  return { due, onTime, late, missed: due - onTime - late, rate: due ? (onTime / due) * 100 : null };
}

/** Gabungkan baris per kelas menjadi per siswa */
export function activityByStudent(rows: CourseStudentActivity[]) {
  const map = new Map<string, ActivityCount[]>();
  for (const row of rows) map.set(row.studentId, [...(map.get(row.studentId) ?? []), row]);
  return new Map([...map].map(([studentId, list]) => [studentId, summarizeActivity(list)]));
}
