"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

type MajorField = "code" | "name";
export type MajorState = { errors?: Partial<Record<MajorField, string>>; error?: string; message?: string } | undefined;

const schema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,10}$/, "Kode 2 sampai 10 huruf atau angka, misalnya PPLG."),
  name: z.string().trim().min(3, "Nama jurusan minimal 3 huruf.").max(120, "Nama terlalu panjang."),
});

export async function saveMajor(_: MajorState, formData: FormData): Promise<MajorState> {
  const user = await requireRole("ADMIN");
  const majorId = String(formData.get("majorId") ?? "");
  const parsed = schema.safeParse({ code: formData.get("code") ?? "", name: formData.get("name") ?? "" });
  if (!parsed.success) return { errors: fieldErrors<MajorField>(parsed.error) };
  const clash = await prisma.major.findFirst({ where: { code: parsed.data.code, id: { not: majorId || undefined } }, select: { id: true } });
  if (clash) return { errors: { code: "Kode ini sudah dipakai jurusan lain." } };

  if (majorId) {
    const major = await prisma.major.update({ where: { id: majorId }, data: parsed.data, select: { id: true } }).catch(() => null);
    if (!major) return { error: "Jurusan tidak ditemukan." };
    await writeAudit({ actorId: user.id, actorRole: "ADMIN", action: "major.update", entityType: "Major", entityId: majorId, summary: `Mengubah jurusan ${parsed.data.code} ${parsed.data.name}` });
    refresh();
    return { message: "Jurusan tersimpan." };
  }
  const created = await prisma.major.create({ data: parsed.data, select: { id: true } });
  await writeAudit({ actorId: user.id, actorRole: "ADMIN", action: "major.create", entityType: "Major", entityId: created.id, summary: `Menambah jurusan ${parsed.data.code} ${parsed.data.name}` });
  refresh();
  return { message: `Jurusan ${parsed.data.code} ditambahkan.` };
}

/** Jurusan yang sudah dipakai rombel atau struktur kurikulum hanya bisa dinonaktifkan, tidak dihapus */
export async function removeMajor(_: MajorState, formData: FormData): Promise<MajorState> {
  const user = await requireRole("ADMIN");
  const major = await prisma.major.findUnique({
    where: { id: String(formData.get("majorId") ?? "") },
    select: { id: true, code: true, isActive: true, _count: { select: { classGroups: true, curriculumSubjects: true } } },
  });
  if (!major) return { error: "Jurusan tidak ditemukan." };
  const used = major._count.classGroups + major._count.curriculumSubjects > 0;
  if (used) {
    await prisma.major.update({ where: { id: major.id }, data: { isActive: !major.isActive } });
    await writeAudit({ actorId: user.id, actorRole: "ADMIN", action: "major.update", entityType: "Major", entityId: major.id, summary: `${major.isActive ? "Menonaktifkan" : "Mengaktifkan"} jurusan ${major.code}` });
  } else {
    await prisma.major.delete({ where: { id: major.id } });
    await writeAudit({ actorId: user.id, actorRole: "ADMIN", action: "major.delete", entityType: "Major", entityId: major.id, summary: `Menghapus jurusan ${major.code}` });
  }
  refresh();
  return { message: used ? (major.isActive ? "Jurusan dinonaktifkan. Rombel lama tetap memakainya." : "Jurusan diaktifkan lagi.") : "Jurusan dihapus." };
}
