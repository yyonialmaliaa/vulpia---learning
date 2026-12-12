"use server";

import { redirect } from "next/navigation";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export type DecisionState = { error?: string; noteError?: string } | undefined;

export async function decideReport(_: DecisionState, formData: FormData): Promise<DecisionState> {
  const user = await requireRole("KEPALA_SEKOLAH");
  const report = await prisma.academicReport.findFirst({
    where: { id: String(formData.get("reportId") ?? ""), status: "SUBMITTED" },
    select: { id: true, title: true, createdById: true },
  });
  if (!report) return { error: "Laporan ini tidak sedang menunggu persetujuan." };
  const approve = formData.get("decision") === "approve";
  const note = String(formData.get("note") ?? "").trim().slice(0, 2000);
  if (!approve && note.length < 10) return { noteError: "Tulis alasan laporan dikembalikan, minimal 10 huruf." };

  await prisma.academicReport.update({
    where: { id: report.id },
    data: { status: approve ? "APPROVED" : "REJECTED", reviewedById: user.id, reviewedAt: new Date(), reviewNote: note || null },
  });
  await writeAudit({
    actorId: user.id,
    actorRole: "KEPALA_SEKOLAH",
    action: approve ? "report.approve" : "report.reject",
    entityType: "AcademicReport",
    entityId: report.id,
    summary: `${approve ? "Menyetujui" : "Mengembalikan"} laporan "${report.title}"`,
  });
  await prisma.notification.create({
    data: {
      userId: report.createdById,
      type: "SYSTEM",
      title: approve ? `Laporan disetujui: ${report.title}` : `Laporan dikembalikan: ${report.title}`,
      body: note ? note.slice(0, 140) : "Disetujui kepala sekolah.",
      link: `/kurikulum/laporan/${report.id}`,
    },
  });
  redirect(`/kepala-sekolah/laporan/${report.id}?keputusan=${approve ? "setuju" : "kembali"}`);
}
