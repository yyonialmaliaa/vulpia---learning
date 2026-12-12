"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { ROLE_META } from "@/lib/auth/roles";
import { getTeacherCourse } from "@/lib/courses/access";
import { AUDIENCE } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

type AnnouncementField = "title" | "content" | "courseId" | "audience";
export type AnnouncementState = { errors?: Partial<Record<AnnouncementField, string>>; error?: string } | undefined;

const schema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 huruf.").max(160, "Judul terlalu panjang."),
  content: z.string().trim().min(5, "Tulis isi pengumuman minimal 5 huruf.").max(5000, "Isi pengumuman terlalu panjang."),
});

/** Penulis pengumuman: kepala sekolah untuk sekolah, guru untuk kelas yang diampu */
async function author(formData: FormData) {
  const user = await requireUser();
  const as = formData.get("as");
  if (as === "KEPALA_SEKOLAH" && user.roles.includes("KEPALA_SEKOLAH")) return { user, role: "KEPALA_SEKOLAH" as const };
  if (as === "GURU" && user.roles.includes("GURU") && user.teacherId) return { user, role: "GURU" as const, teacherId: user.teacherId };
  return null;
}

const pageFor = (role: "GURU" | "KEPALA_SEKOLAH") => `/${ROLE_META[role].slug}/pengumuman`;

export async function saveAnnouncement(_: AnnouncementState, formData: FormData): Promise<AnnouncementState> {
  const who = await author(formData);
  if (!who) return { error: "Kamu tidak punya akses menulis pengumuman." };
  const announcementId = String(formData.get("announcementId") ?? "");
  const existing = announcementId ? await prisma.announcement.findUnique({ where: { id: announcementId }, select: { id: true, authorId: true, scope: true } }) : null;
  if (announcementId && (!existing || existing.authorId !== who.user.id)) return { error: "Pengumuman tidak ditemukan." };

  const parsed = schema.safeParse({ title: formData.get("title") ?? "", content: formData.get("content") ?? "" });
  const errors: Partial<Record<AnnouncementField, string>> = parsed.success ? {} : fieldErrors<AnnouncementField>(parsed.error);
  const isPinned = formData.get("isPinned") === "on";

  let target: { scope: "SCHOOL"; audienceRoles: ("SISWA" | "GURU")[] } | { scope: "COURSE"; course: NonNullable<Awaited<ReturnType<typeof getTeacherCourse>>> } | null = null;
  if (who.role === "KEPALA_SEKOLAH") {
    const audience = String(formData.get("audience") ?? "semua");
    if (audience in AUDIENCE) target = { scope: "SCHOOL", audienceRoles: [...AUDIENCE[audience as keyof typeof AUDIENCE].roles] };
    else errors.audience = "Pilih sasaran pengumuman.";
  } else {
    const course = await getTeacherCourse(String(formData.get("courseId") ?? ""), who.teacherId!);
    if (course && !course.isArchived && course.semester.status === "ACTIVE") target = { scope: "COURSE", course };
    else errors.courseId = "Pilih kelas yang kamu ampu semester ini.";
  }
  if (!parsed.success || !target) return { errors };

  const values = {
    title: parsed.data.title,
    content: parsed.data.content,
    isPinned,
    scope: target.scope,
    courseId: target.scope === "COURSE" ? target.course.id : null,
    audienceRoles: target.scope === "SCHOOL" ? target.audienceRoles : [],
  };
  if (existing) {
    await prisma.announcement.update({ where: { id: existing.id }, data: values });
    redirect(`${pageFor(who.role)}?disimpan=ubah#p-${existing.id}`);
  }

  const created = await prisma.announcement.create({ data: { ...values, authorId: who.user.id }, select: { id: true } });
  const anchor = `#p-${created.id}`;
  let recipients: { userId: string; link: string }[] = [];
  if (target.scope === "COURSE") {
    const rows = await prisma.classEnrollment.findMany({
      where: { classGroupId: target.course.classGroupId, academicYearId: target.course.classGroup.academicYearId, student: { status: "AKTIF", user: { isActive: true } } },
      select: { student: { select: { userId: true } } },
    });
    recipients = rows.map((r) => ({ userId: r.student.userId, link: `/siswa/pengumuman${anchor}` }));
  } else {
    const roles = target.audienceRoles.length ? target.audienceRoles : (["SISWA", "GURU"] as const);
    const users = await prisma.user.findMany({ where: { isActive: true, roles: { hasSome: [...roles] }, id: { not: who.user.id } }, select: { id: true, roles: true } });
    recipients = users.map((u) => ({
      userId: u.id,
      link: `${u.roles.includes("SISWA") && roles.includes("SISWA") ? "/siswa" : "/guru"}/pengumuman${anchor}`,
    }));
  }
  const source = target.scope === "COURSE" ? `${target.course.subject.name} ${target.course.classGroup.name}` : "Sekolah";
  await prisma.notification.createMany({
    data: recipients.map((r) => ({ userId: r.userId, type: "ANNOUNCEMENT" as const, title: parsed.data.title, body: `${source}: ${parsed.data.content.slice(0, 120)}`, link: r.link })),
  });
  redirect(`${pageFor(who.role)}?disimpan=baru${anchor}`);
}

export async function deleteAnnouncement(_: AnnouncementState, formData: FormData): Promise<AnnouncementState> {
  const who = await author(formData);
  if (!who) return { error: "Kamu tidak punya akses." };
  const announcement = await prisma.announcement.findUnique({ where: { id: String(formData.get("announcementId") ?? "") }, select: { id: true, authorId: true } });
  if (!announcement || announcement.authorId !== who.user.id) return { error: "Pengumuman tidak ditemukan." };
  await prisma.$transaction([
    prisma.announcement.delete({ where: { id: announcement.id } }),
    prisma.notification.deleteMany({ where: { type: "ANNOUNCEMENT", link: { endsWith: `#p-${announcement.id}` } } }),
  ]);
  redirect(`${pageFor(who.role)}?disimpan=hapus`);
}
