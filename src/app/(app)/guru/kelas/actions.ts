"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { requireTeacher } from "@/lib/auth/dal";
import { getTeacherCourse } from "@/lib/courses/access";
import { MATERIAL_TYPE } from "@/lib/materials";
import { prisma } from "@/lib/prisma";
import { pickFiles, removeStoredFiles, storeUploads, validateUploads } from "@/lib/storage/uploads";
import { fieldErrors, optionalText } from "@/lib/validation";

export type SectionState = { error?: string; errors?: { title?: string }; done?: boolean } | undefined;
type MaterialField = "sectionId" | "title" | "type" | "description" | "url" | "files";
export type MaterialState = { errors?: Partial<Record<MaterialField, string>>; error?: string } | undefined;

/** Kelas milik guru yang sedang masuk dan masih bisa diubah */
async function ownCourse(courseId: string) {
  const user = await requireTeacher();
  const course = await getTeacherCourse(courseId, user.teacherId);
  if (!course || course.isArchived || course.semester.status === "ARCHIVED") return null;
  return { user, course };
}

const sectionSchema = z.object({
  title: z.string().trim().min(3, "Judul bab minimal 3 huruf.").max(120, "Judul bab terlalu panjang."),
  description: optionalText(z.string().trim().max(500)),
});

export async function saveSection(_: SectionState, formData: FormData): Promise<SectionState> {
  const owned = await ownCourse(String(formData.get("courseId") ?? ""));
  if (!owned) return { error: "Kelas tidak ditemukan atau sudah diarsipkan." };
  const parsed = sectionSchema.safeParse({ title: formData.get("title") ?? "", description: formData.get("description") ?? "" });
  if (!parsed.success) return { errors: fieldErrors<"title">(parsed.error) };
  const sectionId = String(formData.get("sectionId") ?? "");

  if (sectionId) {
    const updated = await prisma.courseSection.updateMany({
      where: { id: sectionId, courseId: owned.course.id },
      data: { title: parsed.data.title, description: parsed.data.description ?? null },
    });
    if (updated.count === 0) return { error: "Bab tidak ditemukan." };
  } else {
    const last = await prisma.courseSection.aggregate({ where: { courseId: owned.course.id }, _max: { order: true } });
    await prisma.courseSection.create({
      data: { courseId: owned.course.id, title: parsed.data.title, description: parsed.data.description ?? null, order: (last._max.order ?? -1) + 1 },
    });
  }
  refresh();
  return { done: true };
}

export async function deleteSection(_: SectionState, formData: FormData): Promise<SectionState> {
  const owned = await ownCourse(String(formData.get("courseId") ?? ""));
  if (!owned) return { error: "Kelas tidak ditemukan atau sudah diarsipkan." };
  const section = await prisma.courseSection.findFirst({
    where: { id: String(formData.get("sectionId") ?? ""), courseId: owned.course.id },
    select: { id: true, _count: { select: { materials: true, assignments: true } } },
  });
  if (!section) return { error: "Bab tidak ditemukan." };
  if (section._count.materials + section._count.assignments > 0) return { error: "Pindahkan atau hapus materi dan tugas di bab ini dulu." };
  await prisma.courseSection.delete({ where: { id: section.id } });
  refresh();
  return { done: true };
}

const materialSchema = z.object({
  sectionId: z.string().min(1, "Pilih bab."),
  title: z.string().trim().min(3, "Judul minimal 3 huruf.").max(160, "Judul terlalu panjang."),
  type: z.enum(["TEXT", "DOCUMENT", "PRESENTATION", "VIDEO", "LINK", "PRACTICE"], "Pilih jenis materi."),
  description: optionalText(z.string().trim().max(20_000, "Isi terlalu panjang.")),
  url: optionalText(
    z
      .string()
      .trim()
      .url("Tulis alamat lengkap, diawali https://")
      .refine((value) => /^https?:\/\//.test(value), "Alamat harus diawali http:// atau https://"),
  ),
});

async function notifyStudents(course: NonNullable<Awaited<ReturnType<typeof getTeacherCourse>>>, material: { id: string; title: string }) {
  const students = await prisma.classEnrollment.findMany({
    where: { classGroupId: course.classGroupId, academicYearId: course.classGroup.academicYearId, student: { status: "AKTIF" } },
    select: { student: { select: { userId: true } } },
  });
  if (students.length === 0) return;
  await prisma.notification.createMany({
    data: students.map((s) => ({
      userId: s.student.userId,
      type: "MATERIAL" as const,
      title: `Materi baru: ${material.title}`,
      body: course.subject.name,
      link: `/siswa/materi/${material.id}`,
    })),
  });
}

export async function saveMaterial(_: MaterialState, formData: FormData): Promise<MaterialState> {
  const owned = await ownCourse(String(formData.get("courseId") ?? ""));
  if (!owned) return { error: "Kelas tidak ditemukan atau sudah diarsipkan." };
  const { user, course } = owned;
  const materialId = String(formData.get("materialId") ?? "");
  const publish = formData.get("intent") === "publish";

  const parsed = materialSchema.safeParse({
    sectionId: formData.get("sectionId") ?? "",
    title: formData.get("title") ?? "",
    type: formData.get("type") ?? "",
    description: formData.get("description") ?? "",
    url: formData.get("url") ?? "",
  });
  if (!parsed.success) return { errors: fieldErrors<MaterialField>(parsed.error) };
  const data = parsed.data;
  const rules = MATERIAL_TYPE[data.type];

  const [section, existing] = await Promise.all([
    prisma.courseSection.findFirst({ where: { id: data.sectionId, courseId: course.id }, select: { id: true } }),
    materialId
      ? prisma.material.findFirst({ where: { id: materialId, courseId: course.id }, select: { id: true, status: true, publishedAt: true, files: { select: { id: true } } } })
      : null,
  ]);
  if (!section) return { errors: { sectionId: "Bab tidak ditemukan." } };
  if (materialId && !existing) return { error: "Materi tidak ditemukan." };

  const newFiles = rules.file ? pickFiles(formData, "files") : [];
  const removeIds = formData.getAll("removeFileIds").map(String);
  const keptFiles = (existing?.files ?? []).filter((f) => !removeIds.includes(f.id)).length;
  const uploadError = await validateUploads(newFiles);
  if (uploadError) return { errors: { files: uploadError } };

  if (publish) {
    if (data.type === "TEXT" && !data.description) return { errors: { description: "Tulis isi materinya dulu." } };
    if (data.type === "LINK" && !data.url) return { errors: { url: "Isi alamat tautannya." } };
    if (data.type === "VIDEO" && !data.url && keptFiles + newFiles.length === 0) return { errors: { url: "Isi tautan video atau unggah file MP4." } };
    if ((data.type === "DOCUMENT" || data.type === "PRESENTATION") && keptFiles + newFiles.length === 0) return { errors: { files: "Unggah minimal satu file." } };
  }

  const firstPublish = publish && !existing?.publishedAt;
  const values = {
    sectionId: section.id,
    title: data.title,
    type: data.type,
    description: data.description ?? null,
    url: rules.url ? (data.url ?? null) : null,
    allowDownload: formData.get("allowDownload") === "on",
    status: publish ? ("PUBLISHED" as const) : ("DRAFT" as const),
    publishedAt: publish ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null),
  };

  let id = materialId;
  if (existing) {
    await prisma.material.update({ where: { id: existing.id }, data: values });
  } else {
    const last = await prisma.material.aggregate({ where: { sectionId: section.id }, _max: { order: true } });
    id = (await prisma.material.create({ data: { ...values, courseId: course.id, createdById: user.id, order: (last._max.order ?? -1) + 1 }, select: { id: true } })).id;
  }

  try {
    if (newFiles.length) await storeUploads(newFiles, user.id, { materialId: id });
  } catch (error) {
    if (!existing) await prisma.material.delete({ where: { id } });
    return { errors: { files: error instanceof Error ? error.message : "File gagal disimpan." } };
  }
  if (removeIds.length) await removeStoredFiles({ id: { in: removeIds }, materialId: id });
  if (firstPublish) await notifyStudents(course, { id, title: data.title });

  redirect(`/guru/kelas/${course.id}?tab=materi&disimpan=${publish ? "terbit" : "draf"}`);
}

export async function setMaterialStatus(_: SectionState, formData: FormData): Promise<SectionState> {
  const owned = await ownCourse(String(formData.get("courseId") ?? ""));
  if (!owned) return { error: "Kelas tidak ditemukan atau sudah diarsipkan." };
  const publish = formData.get("publish") === "true";
  const material = await prisma.material.findFirst({
    where: { id: String(formData.get("materialId") ?? ""), courseId: owned.course.id },
    select: { id: true, title: true, type: true, description: true, url: true, publishedAt: true, _count: { select: { files: true } } },
  });
  if (!material) return { error: "Materi tidak ditemukan." };
  if (publish) {
    const empty =
      (material.type === "TEXT" && !material.description) ||
      (material.type === "LINK" && !material.url) ||
      ((material.type === "DOCUMENT" || material.type === "PRESENTATION") && material._count.files === 0);
    if (empty) return { error: "Lengkapi isi materi ini dulu sebelum diterbitkan." };
  }

  await prisma.material.update({
    where: { id: material.id },
    data: { status: publish ? "PUBLISHED" : "DRAFT", publishedAt: publish ? (material.publishedAt ?? new Date()) : material.publishedAt },
  });
  if (publish && !material.publishedAt) await notifyStudents(owned.course, material);
  refresh();
  return { done: true };
}

export async function deleteMaterial(_: SectionState, formData: FormData): Promise<SectionState> {
  const owned = await ownCourse(String(formData.get("courseId") ?? ""));
  if (!owned) return { error: "Kelas tidak ditemukan atau sudah diarsipkan." };
  const material = await prisma.material.findFirst({
    where: { id: String(formData.get("materialId") ?? ""), courseId: owned.course.id },
    select: { id: true, title: true },
  });
  if (!material) return { error: "Materi tidak ditemukan." };

  await removeStoredFiles({ materialId: material.id });
  await prisma.material.delete({ where: { id: material.id } });
  await writeAudit({
    actorId: owned.user.id,
    actorRole: "GURU",
    action: "material.delete",
    entityType: "Material",
    entityId: material.id,
    summary: `Menghapus materi "${material.title}" dari ${owned.course.subject.name} ${owned.course.classGroup.name}`,
  });
  refresh();
  return { done: true };
}
