import "server-only";
import { getStudentCourse, getTeacherCourse } from "@/lib/courses/access";
import { prisma } from "@/lib/prisma";

const assignmentSelect = {
  id: true,
  courseId: true,
  sectionId: true,
  title: true,
  instructions: true,
  submissionType: true,
  dueAt: true,
  allowLateSubmission: true,
  status: true,
  publishedAt: true,
  section: { select: { title: true } },
  files: { orderBy: { createdAt: "asc" as const }, select: { id: true, originalName: true, size: true, mimeType: true } },
} as const;

export async function getTeacherAssignment(assignmentId: string, teacherId: string) {
  const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId }, select: assignmentSelect });
  if (!assignment) return null;
  const course = await getTeacherCourse(assignment.courseId, teacherId);
  return course ? { assignment, course } : null;
}

/** Hanya tugas terbit di kelas yang diikuti siswa */
export async function getStudentAssignment(assignmentId: string, studentId: string) {
  const assignment = await prisma.assignment.findFirst({ where: { id: assignmentId, status: "PUBLISHED" }, select: assignmentSelect });
  if (!assignment) return null;
  const course = await getStudentCourse(assignment.courseId, studentId);
  return course ? { assignment, course } : null;
}
