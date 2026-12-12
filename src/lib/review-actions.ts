"use server";

import { redirect } from "next/navigation";
import { writeAudit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export type ReviewState = { error?: string; noteError?: string } | undefined;

/** Review modul ajar oleh kurikulum, atau kepala sekolah untuk modul milik staf kurikulum */
export async function reviewModule(_: ReviewState, formData: FormData): Promise<ReviewState> {
  const user = await requireUser();
  const as = formData.get("as");
  if (!(as === "KURIKULUM" || as === "KEPALA_SEKOLAH") || !user.roles.includes(as)) return { error: "Kamu tidak punya akses mereview modul ajar." };
  const teachingModule = await prisma.teachingModule.findUnique({
    where: { id: String(formData.get("moduleId") ?? "") },
    select: { id: true, title: true, status: true, courseId: true, teacher: { select: { userId: true, user: { select: { name: true } } } } },
  });
  if (!teachingModule) return { error: "Modul ajar tidak ditemukan." };
  if (teachingModule.teacher.userId === user.id) return { error: "Modul milikmu sendiri direview kepala sekolah." };

  const approve = formData.get("decision") === "approve";
  const note = String(formData.get("note") ?? "").trim().slice(0, 2000);
  if (!approve && note.length < 10) return { noteError: "Tulis bagian yang perlu direvisi, minimal 10 huruf." };

  await prisma.teachingModule.update({
    where: { id: teachingModule.id },
    data: { status: approve ? "APPROVED" : "NEEDS_REVISION", reviewNote: note || (approve ? "Sudah sesuai." : null), reviewedById: user.id, reviewedAt: new Date() },
  });
  await writeAudit({
    actorId: user.id,
    actorRole: as,
    action: "module.review",
    entityType: "TeachingModule",
    entityId: teachingModule.id,
    summary: `${approve ? "Menyetujui" : "Meminta revisi"} modul ajar "${teachingModule.title}" dari ${teachingModule.teacher.user.name}`,
  });
  await prisma.notification.create({
    data: {
      userId: teachingModule.teacher.userId,
      type: "EVALUATION",
      title: approve ? `Modul ajar disetujui: ${teachingModule.title}` : `Modul ajar perlu revisi: ${teachingModule.title}`,
      body: note ? note.slice(0, 140) : "Sudah sesuai, silakan dilaksanakan.",
      link: `/guru/kelas/${teachingModule.courseId}?tab=modul`,
    },
  });
  const back = String(formData.get("returnTo") ?? "");
  const safe = back.startsWith("/kurikulum/monitoring") || back.startsWith("/kepala-sekolah/evaluasi-guru") ? back.split("#")[0] : "/kurikulum/monitoring?tab=modul";
  redirect(`${safe}${safe.includes("?") ? "&" : "?"}ditinjau=${approve ? "setuju" : "revisi"}`);
}
