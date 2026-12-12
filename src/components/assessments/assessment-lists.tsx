import { CalendarClock, ChevronRight, PenLine } from "lucide-react";
import Link from "next/link";
import { OpensBadge } from "@/components/dashboard/due-badge";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { Prisma } from "@/generated/prisma/client";
import type { AssessmentType, ContentStatus } from "@/generated/prisma/enums";
import { ASSESSMENT_TYPE, assessmentPhase, quizState, type QuizState } from "@/lib/assessments";
import { finalizeExpiredAttempts } from "@/lib/courses/assessments";
import { formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";

export type TeacherQuizRow = {
  id: string;
  title: string;
  type: AssessmentType;
  status: ContentStatus;
  opensAt: Date;
  closesAt: Date;
  courseLabel?: string;
  students: number;
  attempted: number;
  pending: number;
};

function PhaseBadge({ opensAt, closesAt, now }: { opensAt: Date; closesAt: Date; now: Date }) {
  const phase = assessmentPhase({ opensAt, closesAt }, now);
  if (phase === "akan") return <OpensBadge at={opensAt} now={now} />;
  if (phase === "buka") return <Badge tone="lime">Sedang dibuka</Badge>;
  return <Badge tone="slate">Ditutup</Badge>;
}

export function TeacherQuizList({ rows, now = new Date() }: { rows: TeacherQuizRow[]; now?: Date }) {
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.id}>
          <Link href={`/guru/ujian/${row.id}`} className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-periwinkle-200 text-periwinkle-700">
              <PenLine className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              {row.courseLabel && <span className="block wrap-break-word font-display text-[11px] font-bold text-primary-600">{row.courseLabel}</span>}
              <span className="block wrap-break-word font-display font-bold">{row.title}</span>
              <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                <Badge tone="outline">{ASSESSMENT_TYPE[row.type].short}</Badge>
                {row.status === "DRAFT" ? <Badge tone="slate">Draf</Badge> : <PhaseBadge opensAt={row.opensAt} closesAt={row.closesAt} now={now} />}
                <span>
                  Tutup {formatDateTime(row.closesAt)}
                  {row.status === "PUBLISHED" && ` · ${row.attempted}/${row.students} mengerjakan`}
                </span>
              </span>
            </span>
            {row.pending > 0 && <Badge tone="peach">{row.pending} perlu dikoreksi</Badge>}
            <ChevronRight className="size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export type StudentQuizRow = { id: string; title: string; type: AssessmentType; opensAt: Date; closesAt: Date; durationMinutes: number; courseLabel?: string; state: QuizState };

export function StudentQuizList({ rows, now = new Date() }: { rows: StudentQuizRow[]; now?: Date }) {
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.id}>
          <Link href={`/siswa/ujian/${row.id}`} className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-card transition hover:ring-1 hover:ring-primary-200">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-periwinkle-200 text-periwinkle-700">
              <PenLine className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              {row.courseLabel && <span className="block wrap-break-word font-display text-[11px] font-bold text-primary-600">{row.courseLabel}</span>}
              <span className="block wrap-break-word font-display font-bold">{row.title}</span>
              <span className="block wrap-break-word text-xs text-ink-muted">
                {ASSESSMENT_TYPE[row.type].label} · {row.durationMinutes} menit ·{" "}
                {row.state.key === "akan" ? `dibuka ${formatDateTime(row.opensAt)}` : `tutup ${formatDateTime(row.closesAt)}`}
              </span>
            </span>
            {row.state.key === "akan" ? (
              <OpensBadge at={row.opensAt} now={now} />
            ) : (
              <Badge tone={row.state.tone} className="shrink-0">
                {row.state.label}
              </Badge>
            )}
            <ChevronRight className="hidden size-5 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 sm:block" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export const quizRowSelect = {
  id: true,
  courseId: true,
  title: true,
  type: true,
  status: true,
  opensAt: true,
  closesAt: true,
  durationMinutes: true,
  attempts: { select: { studentId: true, status: true } },
} as const;

export function toTeacherRow(a: { id: string; title: string; type: AssessmentType; status: ContentStatus; opensAt: Date; closesAt: Date; attempts: { studentId: string; status: string }[] }, students: number, courseLabel?: string): TeacherQuizRow {
  return {
    id: a.id,
    title: a.title,
    type: a.type,
    status: a.status,
    opensAt: a.opensAt,
    closesAt: a.closesAt,
    courseLabel,
    students,
    attempted: new Set(a.attempts.map((t) => t.studentId)).size,
    pending: a.attempts.filter((t) => t.status === "SUBMITTED").length,
  };
}

/** Jadwal STS atau SAS dari kurikulum yang soalnya belum disiapkan guru */
export async function PendingExamSlots({ where, editable }: { where: Prisma.ExamSlotWhereInput; editable: boolean }) {
  const slots = await prisma.examSlot.findMany({
    where: { AND: [where, { assessment: null, endsAt: { gte: new Date() } }] },
    orderBy: { startsAt: "asc" },
    select: { id: true, courseId: true, startsAt: true, examPeriod: { select: { name: true, type: true } }, course: { select: { subject: { select: { name: true } }, classGroup: { select: { name: true } } } } },
  });
  if (slots.length === 0) return null;
  return (
    <ul className="mb-4 space-y-2">
      {slots.map((slot) => (
        <li key={slot.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-peach-100 p-4">
          <CalendarClock className="size-5 shrink-0 text-tertiary-800" aria-hidden />
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-display font-bold">
              {ASSESSMENT_TYPE[slot.examPeriod.type].short} {slot.course.subject.name} {slot.course.classGroup.name}
            </span>
            <span className="text-ink-soft">Dijadwalkan kurikulum {formatDateTime(slot.startsAt)}. Soalnya belum disiapkan.</span>
          </span>
          {editable && (
            <ButtonLink href={`/guru/kelas/${slot.courseId}/kuis/baru?slot=${slot.id}`} size="sm">
              Siapkan soal
            </ButtonLink>
          )}
        </li>
      ))}
    </ul>
  );
}

export async function TeacherQuizzesTab({ courseId, students, editable }: { courseId: string; students: number; editable: boolean }) {
  const assessments = await prisma.assessment.findMany({ where: { courseId }, orderBy: { opensAt: "desc" }, select: quizRowSelect });
  return (
    <>
      <PendingExamSlots where={{ courseId }} editable={editable} />
      {assessments.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada kuis" description="Buat kuis atau ulangan dari bank soal mapel ini." />
        </Card>
      ) : (
        <TeacherQuizList rows={assessments.map((a) => toTeacherRow(a, students))} />
      )}
    </>
  );
}

export async function StudentQuizzesTab({ courseId, studentId }: { courseId: string; studentId: string }) {
  await finalizeExpiredAttempts({ studentId });
  const now = new Date();
  const assessments = await prisma.assessment.findMany({
    where: { courseId, status: "PUBLISHED" },
    orderBy: { opensAt: "desc" },
    select: {
      id: true,
      title: true,
      type: true,
      opensAt: true,
      closesAt: true,
      durationMinutes: true,
      showResults: true,
      resultsReleasedAt: true,
      attempts: { where: { studentId }, select: { status: true, totalScore: true, deadlineAt: true } },
    },
  });
  if (assessments.length === 0) {
    return (
      <Card>
        <EmptyState title="Belum ada kuis" description="Kuis dan ulangan dari gurumu akan muncul di sini." />
      </Card>
    );
  }
  return <StudentQuizList now={now} rows={assessments.map((a) => ({ ...a, state: quizState(a, a.attempts, now) }))} />;
}
