import type { SubmissionStatus, SubmissionType } from "@/generated/prisma/enums";
import type { Tone } from "@/lib/tones";
import { formatDecimal } from "@/lib/utils";

export const SUBMISSION_TYPE: Record<SubmissionType, { label: string; hint: string }> = {
  FILE_OR_TEXT: { label: "File atau teks", hint: "Siswa boleh mengunggah file, menulis jawaban, atau keduanya." },
  FILE: { label: "Unggah file", hint: "Cocok untuk laporan, desain, atau hasil praktik." },
  TEXT: { label: "Jawaban teks", hint: "Siswa menulis jawaban langsung di Vulpia." },
};

export type TaskState = { key: "belum" | "lewat" | "terkumpul" | "terlambat" | "revisi" | "dinilai"; label: string; tone: Tone };

/** Status tugas dari sudut pandang siswa */
export function taskState(dueAt: Date, submission: { status: SubmissionStatus; isLate: boolean; score: number | null } | null | undefined, now = new Date()): TaskState {
  if (!submission) return dueAt < now ? { key: "lewat", label: "Lewat tenggat", tone: "red" } : { key: "belum", label: "Belum dikerjakan", tone: "slate" };
  if (submission.status === "GRADED") return { key: "dinilai", label: `Dinilai ${formatDecimal(submission.score ?? 0)}`, tone: "lime" };
  if (submission.status === "REVISION_REQUESTED") return { key: "revisi", label: "Perlu revisi", tone: "red" };
  return submission.isLate ? { key: "terlambat", label: "Terkumpul terlambat", tone: "amber" } : { key: "terkumpul", label: "Terkumpul", tone: "periwinkle" };
}
