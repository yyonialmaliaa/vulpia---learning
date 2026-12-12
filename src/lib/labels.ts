import type { EventType, Gender, PeriodStatus, ReportStatus, ReportType, ReviewStatus, StudentStatus, SubjectGroup, TicketCategory, TicketPriority, TicketStatus } from "@/generated/prisma/enums";
import type { Tone } from "@/lib/tones";

export const EVENT_TYPE: Record<EventType, { label: string; tone: Tone }> = {
  KEGIATAN: { label: "Kegiatan", tone: "violet" },
  LIBUR: { label: "Libur", tone: "red" },
  UJIAN: { label: "Ujian", tone: "periwinkle" },
  PENILAIAN: { label: "Penilaian", tone: "peach" },
  LAINNYA: { label: "Lainnya", tone: "slate" },
};

export const REVIEW_STATUS: Record<ReviewStatus, { label: string; tone: Tone }> = {
  SUBMITTED: { label: "Menunggu review", tone: "amber" },
  APPROVED: { label: "Disetujui", tone: "lime" },
  NEEDS_REVISION: { label: "Perlu revisi", tone: "red" },
};

export const REPORT_TYPE: Record<ReportType, string> = {
  SEMESTER_SUMMARY: "Ringkasan semester",
  GRADE_RECAP: "Rekap nilai",
  ACTIVITY_RECAP: "Rekap keaktifan",
  CLASS_PROGRESS: "Progres kelas",
};

export const REPORT_STATUS: Record<ReportStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: "Draf", tone: "slate" },
  SUBMITTED: { label: "Menunggu persetujuan", tone: "amber" },
  APPROVED: { label: "Disetujui", tone: "lime" },
  REJECTED: { label: "Dikembalikan", tone: "red" },
};

export const TICKET_STATUS: Record<TicketStatus, { label: string; tone: Tone }> = {
  OPEN: { label: "Baru", tone: "red" },
  IN_PROGRESS: { label: "Diproses", tone: "amber" },
  RESOLVED: { label: "Selesai", tone: "lime" },
  CLOSED: { label: "Ditutup", tone: "slate" },
};

export const TICKET_CATEGORY: Record<TicketCategory, string> = {
  LOGIN: "Masalah login",
  BUG: "Ada yang error",
  DATA: "Data salah",
  REQUEST: "Permintaan fitur",
  OTHER: "Lainnya",
};

export const TICKET_PRIORITY: Record<TicketPriority, { label: string; tone: Tone }> = {
  LOW: { label: "Rendah", tone: "slate" },
  NORMAL: { label: "Normal", tone: "periwinkle" },
  HIGH: { label: "Tinggi", tone: "red" },
};

export const STUDENT_STATUS: Record<StudentStatus, { label: string; tone: Tone }> = {
  AKTIF: { label: "Aktif", tone: "lime" },
  LULUS: { label: "Lulus", tone: "violet" },
  PINDAH: { label: "Pindah", tone: "slate" },
  KELUAR: { label: "Keluar", tone: "slate" },
};

export const GENDER_LABEL: Record<Gender, string> = {
  LAKI_LAKI: "Laki-laki",
  PEREMPUAN: "Perempuan",
};

export const PERIOD_STATUS: Record<PeriodStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: "Aktif", tone: "lime" },
  PLANNED: { label: "Direncanakan", tone: "periwinkle" },
  ARCHIVED: { label: "Diarsipkan", tone: "slate" },
};

export const SUBJECT_GROUP: Record<SubjectGroup, string> = {
  UMUM: "Mapel umum",
  KEJURUAN: "Kejuruan",
  MUATAN_LOKAL: "Muatan lokal",
  PILIHAN: "Pilihan",
};

/** Sasaran pengumuman sekolah. Kosong artinya semua warga sekolah */
export const AUDIENCE = {
  semua: { label: "Semua warga sekolah", roles: [] as ("SISWA" | "GURU")[] },
  siswa: { label: "Siswa saja", roles: ["SISWA"] as ("SISWA" | "GURU")[] },
  guru: { label: "Guru saja", roles: ["GURU"] as ("SISWA" | "GURU")[] },
} as const;
export type AudienceKey = keyof typeof AUDIENCE;

export function audienceKey(roles: string[]): AudienceKey {
  if (roles.length === 1 && roles[0] === "SISWA") return "siswa";
  if (roles.length === 1 && roles[0] === "GURU") return "guru";
  return "semua";
}

export const NOTE_CATEGORIES = ["Kelengkapan materi", "Penilaian", "Modul ajar", "Keaktifan siswa", "Apresiasi", "Lainnya"];
