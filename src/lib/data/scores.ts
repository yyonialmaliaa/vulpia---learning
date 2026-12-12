import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type CourseStudentScore = { courseId: string; studentId: string; average: number; count: number };

/**
 * Rata-rata nilai tugas yang sudah dinilai dan kuis yang sudah dikoreksi, per siswa per kelas.
 * Bobot nilai akhir (tugas, kuis, STS, SAS) dihitung terpisah di modul Nilai.
 */
export async function getCourseStudentScores(
  semesterId: string,
  options: { teacherId?: string; studentId?: string; releasedOnly?: boolean } = {},
): Promise<CourseStudentScore[]> {
  const released = options.releasedOnly
    ? Prisma.sql`AND (asm."showResults" = 'IMMEDIATELY' OR asm."resultsReleasedAt" <= ${new Date()})`
    : Prisma.empty;
  const byTeacher = options.teacherId ? Prisma.sql`AND c."teacherId" = ${options.teacherId}` : Prisma.empty;
  const byStudent = options.studentId ? Prisma.sql`AND s."studentId" = ${options.studentId}` : Prisma.empty;

  const rows = await prisma.$queryRaw<{ courseId: string; studentId: string; average: number; count: bigint }[]>`
    SELECT s."courseId", s."studentId", AVG(s.score)::float8 AS average, COUNT(*) AS count
    FROM (
      SELECT a."courseId", sub."studentId", sub."score" AS score
      FROM "Submission" sub
      JOIN "Assignment" a ON a."id" = sub."assignmentId"
      WHERE sub."status" = 'GRADED' AND sub."score" IS NOT NULL
      UNION ALL
      SELECT asm."courseId", att."studentId", MAX(att."totalScore") AS score
      FROM "AssessmentAttempt" att
      JOIN "Assessment" asm ON asm."id" = att."assessmentId"
      WHERE att."status" = 'GRADED' AND att."totalScore" IS NOT NULL ${released}
      GROUP BY asm."id", asm."courseId", att."studentId"
    ) s
    JOIN "Course" c ON c."id" = s."courseId"
    WHERE c."semesterId" = ${semesterId} ${byTeacher} ${byStudent}
    GROUP BY s."courseId", s."studentId"`;

  return rows.map((row) => ({ ...row, count: Number(row.count) }));
}

/** Rata-rata dan persentase ketuntasan dari kumpulan nilai siswa per kelas */
export function summarizeScores(scores: CourseStudentScore[], passingScore: (courseId: string) => number) {
  if (scores.length === 0) return { average: null, mastery: null, count: 0 };
  const average = scores.reduce((sum, s) => sum + s.average, 0) / scores.length;
  const passed = scores.filter((s) => s.average >= passingScore(s.courseId)).length;
  return { average, mastery: (passed / scores.length) * 100, count: scores.length };
}
