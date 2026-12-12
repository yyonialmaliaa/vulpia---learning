import "server-only";
import { resultsVisible } from "@/lib/assessments";
export { predicate, PREDICATE_TEXT } from "@/lib/grade-scale";
import { prisma } from "@/lib/prisma";

export type ComponentKey = "tugas" | "kuis" | "sts" | "sas";
export const COMPONENTS: { key: ComponentKey; label: string; weight: "assignmentWeight" | "quizWeight" | "midtermWeight" | "finalWeight" }[] = [
  { key: "tugas", label: "Tugas", weight: "assignmentWeight" },
  { key: "kuis", label: "Kuis dan UH", weight: "quizWeight" },
  { key: "sts", label: "STS", weight: "midtermWeight" },
  { key: "sas", label: "SAS", weight: "finalWeight" },
];
export const DEFAULT_WEIGHTS = { assignmentWeight: 30, quizWeight: 20, midtermWeight: 20, finalWeight: 30 };
export type Weights = typeof DEFAULT_WEIGHTS;

export type ComponentScore = { average: number | null; counted: number; missing: number; pending: number };
export type StudentGrade = {
  studentId: string;
  components: Record<ComponentKey, ComponentScore>;
  final: number | null;
};

const round = (value: number) => Math.round(value * 10) / 10;

export async function getWeights(academicYearId: string): Promise<Weights> {
  const policy = await prisma.gradingPolicy.findUnique({ where: { academicYearId }, select: { assignmentWeight: true, quizWeight: true, midtermWeight: true, finalWeight: true } });
  return policy ?? DEFAULT_WEIGHTS;
}

/**
 * Nilai per komponen untuk satu kelas.
 * Tugas yang tenggatnya lewat tanpa pengumpulan bernilai 0, yang belum dinilai belum dihitung.
 * Kuis yang ditutup tanpa pengerjaan bernilai 0, nilai yang dipakai adalah pengerjaan terbaik.
 * releasedOnly dipakai untuk tampilan siswa: hasil kuis yang belum dirilis tidak ikut.
 */
export async function computeCourseGrades(courseId: string, studentIds: string[], weights: Weights, { releasedOnly = false, now = new Date() } = {}) {
  const [assignments, assessments] = await Promise.all([
    prisma.assignment.findMany({
      where: { courseId, status: "PUBLISHED" },
      select: { id: true, dueAt: true, submissions: { where: { studentId: { in: studentIds } }, select: { studentId: true, status: true, score: true } } },
    }),
    prisma.assessment.findMany({
      where: { courseId, status: "PUBLISHED" },
      select: {
        id: true,
        type: true,
        closesAt: true,
        showResults: true,
        resultsReleasedAt: true,
        attempts: { where: { studentId: { in: studentIds } }, select: { studentId: true, status: true, totalScore: true } },
      },
    }),
  ]);

  const empty = (): ComponentScore => ({ average: null, counted: 0, missing: 0, pending: 0 });
  const totals = new Map<string, Record<ComponentKey, { sum: number } & ComponentScore>>();
  const bucket = (studentId: string, key: ComponentKey) => {
    if (!totals.has(studentId)) totals.set(studentId, { tugas: { sum: 0, ...empty() }, kuis: { sum: 0, ...empty() }, sts: { sum: 0, ...empty() }, sas: { sum: 0, ...empty() } });
    return totals.get(studentId)![key];
  };

  for (const assignment of assignments) {
    const byStudent = new Map(assignment.submissions.map((s) => [s.studentId, s]));
    for (const studentId of studentIds) {
      const b = bucket(studentId, "tugas");
      const submission = byStudent.get(studentId);
      if (submission?.status === "GRADED" && submission.score !== null) {
        b.sum += submission.score;
        b.counted++;
      } else if (submission) {
        b.pending++;
      } else if (assignment.dueAt < now) {
        b.counted++;
        b.missing++;
      }
    }
  }

  for (const assessment of assessments) {
    const key: ComponentKey = assessment.type === "MIDTERM" ? "sts" : assessment.type === "FINAL" ? "sas" : "kuis";
    const hidden = releasedOnly && !resultsVisible(assessment, now);
    for (const studentId of studentIds) {
      const b = bucket(studentId, key);
      const mine = assessment.attempts.filter((a) => a.studentId === studentId);
      const graded = mine.filter((a) => a.status === "GRADED" && a.totalScore !== null);
      if (mine.length && hidden) {
        b.pending++;
      } else if (graded.length) {
        b.sum += Math.max(...graded.map((a) => a.totalScore!));
        b.counted++;
      } else if (mine.length) {
        b.pending++;
      } else if (assessment.closesAt < now) {
        b.counted++;
        b.missing++;
      }
    }
  }

  return studentIds.map((studentId): StudentGrade => {
    const components = {} as Record<ComponentKey, ComponentScore>;
    let weighted = 0;
    let weightSum = 0;
    for (const { key, weight } of COMPONENTS) {
      const b = totals.get(studentId)?.[key] ?? { sum: 0, ...empty() };
      const average = b.counted ? round(b.sum / b.counted) : null;
      components[key] = { average, counted: b.counted, missing: b.missing, pending: b.pending };
      if (average !== null && weights[weight] > 0) {
        weighted += average * weights[weight];
        weightSum += weights[weight];
      }
    }
    return { studentId, components, final: weightSum ? round(weighted / weightSum) : null };
  });
}

/** Buku nilai satu kelas: siswa, nilai per komponen, hitungan, dan nilai akhir yang tersimpan */
export async function getGradebook(course: { id: string; classGroupId: string; passingScore: number; classGroup: { academicYearId: string } }) {
  const [weights, enrollments, finals] = await Promise.all([
    getWeights(course.classGroup.academicYearId),
    prisma.classEnrollment.findMany({
      where: { classGroupId: course.classGroupId, academicYearId: course.classGroup.academicYearId },
      orderBy: { student: { user: { name: "asc" } } },
      select: { student: { select: { id: true, user: { select: { name: true, nomorInduk: true } } } } },
    }),
    prisma.finalGrade.findMany({ where: { courseId: course.id }, select: { studentId: true, score: true, predicate: true, description: true, status: true } }),
  ]);
  const grades = await computeCourseGrades(
    course.id,
    enrollments.map((e) => e.student.id),
    weights,
  );
  const finalBy = new Map(finals.map((f) => [f.studentId, f]));
  const students = enrollments.map(({ student }, i) => ({ id: student.id, name: student.user.name, nis: student.user.nomorInduk, grade: grades[i], final: finalBy.get(student.id) ?? null }));
  return { weights, students, finalized: finals.some((f) => f.status === "FINALIZED") };
}
