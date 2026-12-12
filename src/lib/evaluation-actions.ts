"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireTeacher, requireUser } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/period";
import { NOTE_CATEGORIES } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { fieldErrors, optionalText } from "@/lib/validation";

type NoteField = "teacherId" | "courseId" | "category" | "content";
export type NoteState = { errors?: Partial<Record<NoteField, string>>; error?: string; message?: string } | undefined;

const schema = z.object({
  teacherId: z.string().min(1, "Pilih guru."),
  courseId: optionalText(z.string()),
  category: z.enum(NOTE_CATEGORIES as [string, ...string[]], "Pilih kategori."),
  content: z.string().trim().min(10, "Tulis catatan minimal 10 huruf.").max(2000, "Catatan terlalu panjang."),
});

export async function createEvaluationNote(_: NoteState, formData: FormData): Promise<NoteState> {
  const user = await requireUser();
  const as = formData.get("as");
  if (!(as === "KURIKULUM" || as === "KEPALA_SEKOLAH") || !user.roles.includes(as)) return { error: "Kamu tidak punya akses menulis catatan evaluasi." };
  const parsed = schema.safeParse(Object.fromEntries(["teacherId", "courseId", "category", "content"].map((k) => [k, formData.get(k) ?? ""])));
  if (!parsed.success) return { errors: fieldErrors<NoteField>(parsed.error) };
  const data = parsed.data;
  const teacher = await prisma.teacher.findUnique({ where: { id: data.teacherId }, select: { id: true, userId: true } });
  if (!teacher) return { errors: { teacherId: "Guru tidak ditemukan." } };
  if (teacher.userId === user.id) return { errors: { teacherId: "Catatan evaluasi tidak bisa ditulis untuk diri sendiri." } };
  if (data.courseId) {
    const semester = await getActiveSemester();
    const course = await prisma.course.findFirst({ where: { id: data.courseId, teacherId: teacher.id, semesterId: semester?.id ?? "" }, select: { id: true } });
    if (!course) return { errors: { courseId: "Kelas ini tidak diampu guru tersebut semester ini." } };
  }
  await prisma.evaluationNote.create({
    data: { teacherId: teacher.id, courseId: data.courseId ?? null, authorId: user.id, authorRole: as, category: data.category, content: data.content },
  });
  await prisma.notification.create({
    data: {
      userId: teacher.userId,
      type: "EVALUATION",
      title: `Catatan evaluasi: ${data.category}`,
      body: `Dari ${user.name}. ${data.content.slice(0, 120)}`,
      link: "/guru/catatan",
    },
  });
  refresh();
  return { message: "Catatan terkirim ke guru." };
}

export async function acknowledgeNote(noteId: string) {
  const user = await requireTeacher();
  if (typeof noteId !== "string") return;
  await prisma.evaluationNote.updateMany({ where: { id: noteId, teacherId: user.teacherId, acknowledgedAt: null }, data: { acknowledgedAt: new Date() } });
  refresh();
}
