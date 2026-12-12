import { ChevronRight, FileBarChart } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { ReportStatus, ReportType } from "@/generated/prisma/enums";
import { formatDateTime } from "@/lib/datetime";
import { REPORT_STATUS, REPORT_TYPE } from "@/lib/labels";

export type ReportRow = { id: string; title: string; type: ReportType; status: ReportStatus; updatedAt: Date; submittedAt: Date | null; createdBy: { name: string } };

export function ReportList({ rows, hrefBase }: { rows: ReportRow[]; hrefBase: string }) {
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`${hrefBase}/${r.id}`} className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-periwinkle-200 text-periwinkle-700">
              <FileBarChart className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block wrap-break-word font-display text-[11px] font-bold text-primary-600">{REPORT_TYPE[r.type]}</span>
              <span className="block wrap-break-word font-display font-bold">{r.title}</span>
              <span className="block wrap-break-word text-xs text-ink-muted">
                {r.createdBy.name} · {r.submittedAt ? `diajukan ${formatDateTime(r.submittedAt)}` : `diubah ${formatDateTime(r.updatedAt)}`}
              </span>
            </span>
            <Badge tone={REPORT_STATUS[r.status].tone} className="shrink-0">
              {REPORT_STATUS[r.status].label}
            </Badge>
            <ChevronRight className="hidden size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 sm:block" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
