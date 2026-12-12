import { ChevronRight, ClipboardList } from "lucide-react";
import Link from "next/link";
import { DueBadge } from "@/components/dashboard/due-badge";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";

export type TeacherAssignmentRow = {
  id: string;
  title: string;
  status: "DRAFT" | "PUBLISHED";
  dueAt: Date;
  courseLabel?: string;
  students: number;
  submitted: number;
  waiting: number;
};

export function TeacherAssignmentList({ rows, now = new Date() }: { rows: TeacherAssignmentRow[]; now?: Date }) {
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.id}>
          <Link href={`/guru/tugas/${row.id}`} className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-peach-200 text-tertiary-900">
              <ClipboardList className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              {row.courseLabel && <span className="block wrap-break-word font-display text-[11px] font-bold text-primary-600">{row.courseLabel}</span>}
              <span className="block wrap-break-word font-display font-bold">{row.title}</span>
              <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                {row.status === "DRAFT" ? <Badge tone="slate">Draf</Badge> : row.dueAt < now ? <Badge tone="slate">Tenggat lewat</Badge> : <DueBadge at={row.dueAt} now={now} />}
                <span>
                  {formatDateTime(row.dueAt)} · {row.submitted}/{row.students} mengumpulkan
                </span>
              </span>
            </span>
            {row.waiting > 0 && <Badge tone="peach">{row.waiting} perlu dinilai</Badge>}
            <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export async function TeacherAssignmentsTab({ courseId, students }: { courseId: string; students: number }) {
  const assignments = await prisma.assignment.findMany({
    where: { courseId },
    orderBy: [{ dueAt: "desc" }],
    select: { id: true, title: true, status: true, dueAt: true, submissions: { select: { status: true } } },
  });
  if (assignments.length === 0) {
    return (
      <Card>
        <EmptyState title="Belum ada tugas" description="Buat tugas pertama untuk kelas ini." />
      </Card>
    );
  }
  return (
    <TeacherAssignmentList
      rows={assignments.map((a) => ({
        id: a.id,
        title: a.title,
        status: a.status,
        dueAt: a.dueAt,
        students,
        submitted: a.submissions.length,
        waiting: a.submissions.filter((s) => s.status === "SUBMITTED").length,
      }))}
    />
  );
}
