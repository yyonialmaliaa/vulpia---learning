import { ChevronRight, ClipboardList } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { taskState } from "@/lib/assignments";
import { dueLabel, formatDateTime } from "@/lib/datetime";
import type { SubmissionStatus } from "@/generated/prisma/enums";

export type StudentTaskRow = {
  id: string;
  title: string;
  dueAt: Date;
  courseLabel?: string;
  submission: { status: SubmissionStatus; isLate: boolean; score: number | null } | null;
};

export function StudentTaskList({ rows, now = new Date() }: { rows: StudentTaskRow[]; now?: Date }) {
  return (
    <ul className="space-y-2">
      {rows.map((row) => {
        const state = taskState(row.dueAt, row.submission, now);
        const open = state.key === "belum" || state.key === "revisi";
        return (
          <li key={row.id}>
            <Link href={`/siswa/tugas/${row.id}`} className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-peach-200 text-tertiary-900">
                <ClipboardList className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                {row.courseLabel && <span className="block wrap-break-word font-display text-[11px] font-bold text-primary-600">{row.courseLabel}</span>}
                <span className="block wrap-break-word font-display font-bold">{row.title}</span>
                <span className="block wrap-break-word text-xs text-ink-muted">
                  Tenggat {formatDateTime(row.dueAt)}
                  {open && row.dueAt > now && ` · ${dueLabel(row.dueAt, now).toLowerCase()}`}
                </span>
              </span>
              <Badge tone={state.tone} className="shrink-0">
                {state.label}
              </Badge>
              <ChevronRight className="hidden size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 sm:block" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
