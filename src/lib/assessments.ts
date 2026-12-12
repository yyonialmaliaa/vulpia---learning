import type { AssessmentType, AttemptStatus, Difficulty, QuestionType, ResultVisibility } from "@/generated/prisma/enums";
import type { Tone } from "@/lib/tones";
import { formatDecimal } from "@/lib/utils";

export const ASSESSMENT_TYPE: Record<AssessmentType, { label: string; short: string }> = {
  QUIZ: { label: "Kuis", short: "Kuis" },
  DAILY_TEST: { label: "Ulangan harian", short: "UH" },
  MIDTERM: { label: "Sumatif tengah semester", short: "STS" },
  FINAL: { label: "Sumatif akhir semester", short: "SAS" },
};

export const QUESTION_TYPE: Record<QuestionType, { label: string; hint: string }> = {
  MULTIPLE_CHOICE: { label: "Pilihan ganda", hint: "Satu jawaban benar dari beberapa pilihan. Dinilai otomatis." },
  TRUE_FALSE: { label: "Benar atau salah", hint: "Siswa memilih Benar atau Salah. Dinilai otomatis." },
  ESSAY: { label: "Uraian", hint: "Siswa menulis jawaban. Kamu yang mengoreksi." },
};

export const DIFFICULTY: Record<Difficulty, { label: string; tone: Tone }> = {
  EASY: { label: "Mudah", tone: "lime" },
  MEDIUM: { label: "Sedang", tone: "amber" },
  HARD: { label: "Sulit", tone: "red" },
};

export const RESULT_VISIBILITY: Record<ResultVisibility, { label: string; hint: string }> = {
  IMMEDIATELY: { label: "Langsung", hint: "Nilai muncul begitu siswa selesai. Kunci jawaban tampil setelah kuis ditutup." },
  AFTER_CLOSE: { label: "Setelah ditutup", hint: "Nilai dan kunci jawaban muncul untuk semua siswa saat kuis ditutup." },
  MANUAL: { label: "Saya rilis sendiri", hint: "Nilai baru muncul setelah kamu menekan Rilis hasil." },
};

export const TRUE_FALSE_OPTIONS = ["Benar", "Salah"];
export const MAX_OPTIONS = 6;
/** Toleransi jaringan untuk jawaban yang dikirim tepat saat waktu habis */
export const SUBMIT_GRACE_MS = 60_000;

type Window = { opensAt: Date; closesAt: Date };

export function assessmentPhase({ opensAt, closesAt }: Window, now = new Date()) {
  if (now < opensAt) return "akan" as const;
  if (now > closesAt) return "tutup" as const;
  return "buka" as const;
}

export function resultsVisible(assessment: { showResults: ResultVisibility; resultsReleasedAt: Date | null }, now = new Date()) {
  if (assessment.showResults === "IMMEDIATELY") return true;
  return assessment.resultsReleasedAt !== null && assessment.resultsReleasedAt <= now;
}

/** Tanggal rilis hasil yang disimpan, supaya kueri nilai cukup membaca satu kolom */
export function releaseDate(showResults: ResultVisibility, closesAt: Date, previous?: { showResults: ResultVisibility; resultsReleasedAt: Date | null }) {
  if (showResults === "AFTER_CLOSE") return closesAt;
  if (showResults === "MANUAL" && previous?.showResults === "MANUAL") return previous.resultsReleasedAt;
  return null;
}

export function toPercent(earned: number, total: number) {
  return total > 0 ? Math.round((earned / total) * 1000) / 10 : 0;
}

export type QuizState = { key: "akan" | "buka" | "berlangsung" | "koreksi" | "selesai" | "dinilai" | "terlewat"; label: string; tone: Tone };

/** Status kuis dari sudut pandang siswa, memakai pengerjaan terbaik atau yang sedang berjalan */
export function quizState(
  assessment: Window & { showResults: ResultVisibility; resultsReleasedAt: Date | null },
  attempts: { status: AttemptStatus; totalScore: number | null; deadlineAt: Date }[],
  now = new Date(),
): QuizState {
  const running = attempts.find((a) => a.status === "IN_PROGRESS" && a.deadlineAt > now);
  if (running) return { key: "berlangsung", label: "Sedang dikerjakan", tone: "violet" };
  const done = attempts.filter((a) => a.status !== "IN_PROGRESS" || a.deadlineAt <= now);
  if (done.length === 0) {
    const phase = assessmentPhase(assessment, now);
    if (phase === "akan") return { key: "akan", label: "Belum dibuka", tone: "periwinkle" };
    if (phase === "tutup") return { key: "terlewat", label: "Tidak dikerjakan", tone: "red" };
    return { key: "buka", label: "Belum dikerjakan", tone: "amber" };
  }
  const graded = done.filter((a) => a.status === "GRADED" && a.totalScore !== null);
  if (graded.length && resultsVisible(assessment, now)) {
    const best = Math.max(...graded.map((a) => a.totalScore!));
    return { key: "dinilai", label: `Nilai ${formatDecimal(best)}`, tone: "lime" };
  }
  if (done.some((a) => a.status === "SUBMITTED")) return { key: "koreksi", label: "Menunggu koreksi", tone: "peach" };
  return { key: "selesai", label: "Selesai", tone: "periwinkle" };
}
