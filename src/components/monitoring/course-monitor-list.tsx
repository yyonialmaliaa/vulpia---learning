import { MessageSquarePlus } from "lucide-react";
import Link from "next/link";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { ACTIVITY_ALERT } from "@/lib/data/activity";
import type { MonitoringRow } from "@/lib/data/monitoring";
import { REVIEW_STATUS } from "@/lib/labels";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn, formatDecimal, formatPercent } from "@/lib/utils";

function Metric({ label, value, tone }: { label: string; value: string; tone?: "warn" | "ok" }) {
  return (
    <div className="rounded-xl bg-canvas px-2 py-1.5 text-center">
      <dt className="text-[10px] font-semibold text-ink-muted">{label}</dt>
      <dd className={cn("font-display text-sm font-bold tabular-nums", tone === "warn" && "text-red-600", tone === "ok" && "text-secondary-800")}>{value}</dd>
    </div>
  );
}

/** Ringkasan per kelas: kelengkapan isi, modul ajar, keaktifan, nilai, dan antrean penilaian */
export function CourseMonitorList({ rows, noteHref, showTeacher = true }: { rows: MonitoringRow[]; noteHref?: (row: MonitoringRow) => string; showTeacher?: boolean }) {
  return (
    <ul className="space-y-2">
      {rows.map((row) => {
        const moduleStatus: { tone: BadgeTone; label: string } = row.module ? REVIEW_STATUS[row.module] : { tone: "slate", label: "Belum ada modul" };
        return (
          <li key={row.id} className="relative overflow-hidden rounded-2xl bg-white p-4 shadow-card sm:p-5">
            <span className={cn("absolute inset-y-0 left-0 w-1", CARD_TONES[subjectStyle(row.subject.code).tone].accent)} aria-hidden />
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="min-w-0 lg:w-64">
                <p className="wrap-break-word font-display text-sm font-bold">
                  {row.subject.name} <span className="font-semibold text-ink-muted">{row.classGroup.name}</span>
                </p>
                {showTeacher && <p className="wrap-break-word text-xs text-ink-muted">{row.teacherName}</p>}
                <Badge tone={moduleStatus.tone} className="mt-1.5">
                  {moduleStatus.label}
                </Badge>
              </div>
              <dl className="grid flex-1 grid-cols-3 gap-2 sm:grid-cols-6">
                <Metric label="Materi" value={String(row.materials)} tone={row.materials === 0 ? "warn" : undefined} />
                <Metric label="Tugas" value={String(row.assignments)} />
                <Metric label="Kuis" value={String(row.quizzes)} />
                <Metric label="Keaktifan" value={row.activity === null ? "-" : formatPercent(Math.round(row.activity))} tone={row.activity !== null && row.activity < ACTIVITY_ALERT ? "warn" : undefined} />
                <Metric label="Rata-rata" value={row.average === null ? "-" : formatDecimal(row.average)} tone={row.average !== null && row.average < row.passingScore ? "warn" : undefined} />
                <Metric label="Antre nilai" value={String(row.backlog)} tone={row.backlog > 0 ? "warn" : "ok"} />
              </dl>
              {noteHref && (
                <Link href={noteHref(row)} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-700 hover:text-primary-800">
                  <MessageSquarePlus className="size-4" aria-hidden />
                  Catatan
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
