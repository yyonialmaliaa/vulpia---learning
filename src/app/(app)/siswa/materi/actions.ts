"use server";

import { refresh } from "next/cache";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentCourse } from "@/lib/courses/access";
import { prisma } from "@/lib/prisma";

export type CompleteState = { error?: string } | undefined;

async function visibleMaterial(materialId: string, studentId: string) {
  const material = await prisma.material.findFirst({ where: { id: materialId, status: "PUBLISHED" }, select: { id: true, courseId: true } });
  if (!material || !(await getStudentCourse(material.courseId, studentId))) return null;
  return material;
}

/** Dipanggil dari browser setelah halaman materi benar-benar terbuka, bukan saat prefetch */
export async function recordMaterialVisit(materialId: string) {
  const user = await requireStudent();
  if (typeof materialId !== "string" || !(await visibleMaterial(materialId, user.studentId))) return;
  await prisma.materialProgress.upsert({
    where: { materialId_studentId: { materialId, studentId: user.studentId } },
    create: { materialId, studentId: user.studentId },
    update: { lastOpenedAt: new Date() },
  });
}

export async function setMaterialComplete(_: CompleteState, formData: FormData): Promise<CompleteState> {
  const user = await requireStudent();
  const materialId = String(formData.get("materialId") ?? "");
  const complete = formData.get("complete") === "true";
  if (!(await visibleMaterial(materialId, user.studentId))) return { error: "Materi tidak ditemukan." };

  const now = new Date();
  await prisma.materialProgress.upsert({
    where: { materialId_studentId: { materialId, studentId: user.studentId } },
    create: { materialId, studentId: user.studentId, completedAt: complete ? now : null },
    update: { completedAt: complete ? now : null, lastOpenedAt: now },
  });
  refresh();
  return {};
}
