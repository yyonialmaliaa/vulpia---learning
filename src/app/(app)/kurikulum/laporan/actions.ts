"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { buildReportData } from "@/lib/data/reports";
import { getActiveSemester, semesterLabel } from "@/lib/data/period";
import { REPORT_TYPE } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { fieldErrors, optionalText } from "@/lib/validation";

type ReportField = "type" | "classGroupId" | "title" | "summary";
export type ReportState = { errors?: Partial<Record<ReportField, string>>; error?: string; message?: string } | undefined;

const createSchema = z.object({
  type: z.enum(["SEMESTER_SUMMARY", "GRADE_RECAP", "ACTIVITY_RECAP", "CLASS_PROGRESS"], "Pilih jenis laporan."),
  classGroupId: optionalText(z.string()),
  summary: optionalText(z.string().trim().max(3000, "Ringkasan terlalu panjang.")),
});

async function editableReport(reportId: string) {
  return prisma.academicReport.findFirst({
    where: { id: reportId, status: { in: ["DRAFT", "REJECTED"] } },
    select: { id: true, type: true, title: true, semesterId: true, classGroupId: true, status: true },
  });
}

export async function createReport(_: ReportState, formData: FormData): Promise<ReportState> {
  const user = await requireRole("KURIKULUM");
  const semester = await getActiveSemester();
  if (!semester) return { error: "Belum ada semester aktif." };
  const parsed = createSchema.safeParse(Object.fromEntries(["type", "classGroupId", "summary"].map((k) => [k, formData.get(k) ?? ""])));
  if (!parsed.success) return { errors: fieldErrors<ReportField>(parsed.error) };
  const data = parsed.data;
  const group = data.classGroupId ? await prisma.classGroup.findFirst({ where: { id: data.classGroupId, academicYearId: semester.academicYearId }, select: { id: true, name: true } }) : null;
  if (data.classGroupId && !group) return { errors: { classGroupId: "Rombel tidak ditemukan di tahun ajaran ini." } };

  const rows = await buildReportData(data.type, semester.id, group?.id ?? null);
  const report = await prisma.academicReport.create({
    data: {
      semesterId: semester.id,
      classGroupId: group?.id ?? null,
      type: data.type,
      title: `${REPORT_TYPE[data.type]} ${group ? `${group.name} ` : ""}${semesterLabel(semester)}`,
      summary: data.summary ?? null,
      data: rows as Prisma.InputJsonValue,
      createdById: user.id,
    },
    select: { id: true },
  });
  redirect(`/kurikulum/laporan/${report.id}?disimpan=baru`);
}

export async function updateReport(_: ReportState, formData: FormData): Promise<ReportState> {
  await requireRole("KURIKULUM");
  const report = await editableReport(String(formData.get("reportId") ?? ""));
  if (!report) return { error: "Laporan yang sudah diajukan atau disetujui tidak bisa diubah." };
  const title = String(formData.get("title") ?? "").trim();
  const summary = String(formData.get("summary") ?? "").trim();
  if (title.length < 5) return { errors: { title: "Judul minimal 5 huruf." } };
  if (summary.length > 3000) return { errors: { summary: "Ringkasan terlalu panjang." } };
  const regenerate = formData.get("intent") === "refresh";
  await prisma.academicReport.update({
    where: { id: report.id },
    data: {
      title: title.slice(0, 200),
      summary: summary || null,
      ...(regenerate ? { data: (await buildReportData(report.type, report.semesterId, report.classGroupId)) as Prisma.InputJsonValue } : {}),
    },
  });
  refresh();
  return { message: regenerate ? "Data laporan diperbarui dari kondisi terkini." : "Laporan tersimpan." };
}

export async function submitReport(_: ReportState, formData: FormData): Promise<ReportState> {
  const user = await requireRole("KURIKULUM");
  const report = await editableReport(String(formData.get("reportId") ?? ""));
  if (!report) return { error: "Laporan tidak bisa diajukan." };
  const principals = await prisma.user.findMany({ where: { isActive: true, roles: { has: "KEPALA_SEKOLAH" } }, select: { id: true } });
  await prisma.academicReport.update({ where: { id: report.id }, data: { status: "SUBMITTED", submittedAt: new Date(), reviewedAt: null, reviewedById: null } });
  await prisma.notification.createMany({
    data: principals.map((p) => ({ userId: p.id, type: "SYSTEM" as const, title: "Laporan menunggu persetujuan", body: `${report.title} dari ${user.name}`, link: `/kepala-sekolah/laporan/${report.id}` })),
  });
  await writeAudit({ actorId: user.id, actorRole: "KURIKULUM", action: "report.submit", entityType: "AcademicReport", entityId: report.id, summary: `Mengajukan laporan "${report.title}"` });
  redirect(`/kurikulum/laporan/${report.id}?disimpan=ajukan`);
}

export async function deleteReport(_: ReportState, formData: FormData): Promise<ReportState> {
  await requireRole("KURIKULUM");
  const report = await prisma.academicReport.findFirst({ where: { id: String(formData.get("reportId") ?? ""), status: "DRAFT" }, select: { id: true } });
  if (!report) return { error: "Hanya draf yang bisa dihapus." };
  await prisma.academicReport.delete({ where: { id: report.id } });
  redirect("/kurikulum/laporan?disimpan=hapus");
}
