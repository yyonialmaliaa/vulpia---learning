import "server-only";
import type { ReportType } from "@/generated/prisma/enums";
import { getCourseStudentActivity, summarizeActivity } from "@/lib/data/activity";
import { getCourseMonitoring } from "@/lib/data/monitoring";
import { prisma } from "@/lib/prisma";
import { REVIEW_STATUS } from "@/lib/labels";

type Row = Record<string, string | number | null>;
const one = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);
const mean = (values: (number | null)[]) => {
  const list = values.filter((v): v is number => v !== null);
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
};

/**
 * Isi laporan diambil dari data saat laporan dibuat atau diperbarui, lalu disimpan apa adanya.
 * Dengan begitu laporan yang sudah disetujui tidak ikut berubah saat nilai di kelas berubah.
 */
export async function buildReportData(type: ReportType, semesterId: string, classGroupId: string | null): Promise<Row[]> {
  const where = classGroupId ? { classGroupId } : {};
  const { rows } = await getCourseMonitoring(semesterId, where);
  const groups = [...new Map(rows.map((r) => [r.classGroup.id, r.classGroup])).values()];

  if (type === "CLASS_PROGRESS") {
    return rows.map((r) => ({
      kelas: r.classGroup.name,
      mapel: r.subject.name,
      guru: r.teacherName,
      materi: r.materials,
      tugas: r.assignments,
      kuis: r.quizzes,
      modul: r.module ? REVIEW_STATUS[r.module].label : "Belum ada",
    }));
  }
  if (type === "ACTIVITY_RECAP") {
    const activity = await getCourseStudentActivity(semesterId);
    const courseClass = new Map(rows.map((r) => [r.id, r.classGroup.id]));
    return groups.map((g) => {
      const summary = summarizeActivity(activity.filter((a) => courseClass.get(a.courseId) === g.id));
      return { kelas: g.name, keaktifan: one(summary.rate), terlambat: summary.late, terlewat: summary.missed };
    });
  }
  if (type === "GRADE_RECAP" && classGroupId) {
    return rows.map((r) => ({ mapel: r.subject.name, guru: r.teacherName, rataRata: one(r.average), ketuntasan: one(r.mastery) }));
  }
  if (type === "GRADE_RECAP") {
    return groups.map((g) => {
      const list = rows.filter((r) => r.classGroup.id === g.id);
      return { kelas: g.name, rataRata: one(mean(list.map((r) => r.average))), ketuntasan: one(mean(list.map((r) => r.mastery))) };
    });
  }
  const finals = await prisma.finalGrade.groupBy({ by: ["courseId"], where: { status: "FINALIZED", course: { semesterId, ...where } }, _count: { _all: true } });
  const finalized = new Set(finals.map((f) => f.courseId));
  return groups.map((g) => {
    const list = rows.filter((r) => r.classGroup.id === g.id);
    return {
      kelas: g.name,
      rataRata: one(mean(list.map((r) => r.average))),
      ketuntasan: one(mean(list.map((r) => r.mastery))),
      keaktifan: one(mean(list.map((r) => r.activity))),
      nilaiAkhir: `${list.filter((r) => finalized.has(r.id)).length}/${list.length} mapel`,
    };
  });
}
