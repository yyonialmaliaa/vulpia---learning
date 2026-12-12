import { StudentTaskList } from "@/components/courses/student-task-list";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { prisma } from "@/lib/prisma";

export async function StudentAssignmentsTab({ courseId, studentId }: { courseId: string; studentId: string }) {
  const assignments = await prisma.assignment.findMany({
    where: { courseId, status: "PUBLISHED" },
    orderBy: { dueAt: "desc" },
    select: { id: true, title: true, dueAt: true, submissions: { where: { studentId }, select: { status: true, isLate: true, score: true } } },
  });
  if (assignments.length === 0) {
    return (
      <Card>
        <EmptyState title="Belum ada tugas" description="Tugas dari gurumu akan muncul di sini." />
      </Card>
    );
  }
  return <StudentTaskList rows={assignments.map((a) => ({ id: a.id, title: a.title, dueAt: a.dueAt, submission: a.submissions[0] ?? null }))} />;
}
