"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { parseDay, semesterDatesSchema, yearSchema, type YearField } from "@/lib/admin/periods";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { semesterLabel } from "@/lib/data/period";
import { formatDay, formatDayRange } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

export type YearFormState = { errors?: Partial<Record<YearField, string>>; message?: string } | undefined;
export type PeriodActionState = { error?: string; errors?: { startDate?: string; endDate?: string }; done?: boolean } | undefined;

export async function createAcademicYear(_: YearFormState, formData: FormData): Promise<YearFormState> {
  const admin = await requireRole("ADMIN");
  const parsed = yearSchema.safeParse(Object.fromEntries(["name", "curriculumId", "ganjilStart", "ganjilEnd", "genapStart", "genapEnd"].map((k) => [k, formData.get(k) ?? ""])));
  if (!parsed.success) return { errors: fieldErrors<YearField>(parsed.error) };
  const data = parsed.data;

  const newCurriculum = data.curriculumId === "baru" ? String(formData.get("curriculumName") ?? "").trim() : null;
  if (newCurriculum !== null && (newCurriculum.length < 3 || newCurriculum.length > 80)) return { errors: { curriculumId: "Tulis nama kurikulum, 3 sampai 80 huruf." } };
  const [existing, found, latest] = await Promise.all([
    prisma.academicYear.findUnique({ where: { name: data.name }, select: { id: true } }),
    newCurriculum === null ? prisma.curriculum.findFirst({ where: { id: data.curriculumId, isActive: true }, select: { id: true } }) : null,
    prisma.academicYear.findFirst({ orderBy: { startDate: "desc" }, select: { endDate: true, gradingPolicy: true } }),
  ]);
  if (existing) return { errors: { name: "Tahun ajaran ini sudah ada." } };
  if (newCurriculum === null && !found) return { errors: { curriculumId: "Kurikulum tidak ditemukan atau sudah tidak dipakai." } };
  if (latest && parseDay(data.ganjilStart) <= latest.endDate) {
    return { errors: { ganjilStart: `Harus setelah tahun ajaran terakhir selesai (${formatDay(latest.endDate)}).` } };
  }

  const curriculum = found ?? (await prisma.curriculum.create({ data: { name: newCurriculum! }, select: { id: true } }));
  const policy = latest?.gradingPolicy;
  const year = await prisma.academicYear.create({
    data: {
      name: data.name,
      curriculumId: curriculum.id,
      startDate: parseDay(data.ganjilStart),
      endDate: parseDay(data.genapEnd),
      semesters: {
        create: [
          { type: "GANJIL", startDate: parseDay(data.ganjilStart), endDate: parseDay(data.ganjilEnd) },
          { type: "GENAP", startDate: parseDay(data.genapStart), endDate: parseDay(data.genapEnd) },
        ],
      },
      gradingPolicy: {
        create: policy
          ? {
              assignmentWeight: policy.assignmentWeight,
              quizWeight: policy.quizWeight,
              midtermWeight: policy.midtermWeight,
              finalWeight: policy.finalWeight,
              updatedById: admin.id,
            }
          : { updatedById: admin.id },
      },
    },
    select: { id: true },
  });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "academic_year.create",
    entityType: "AcademicYear",
    entityId: year.id,
    summary: `Membuka tahun ajaran ${data.name}`,
  });
  redirect(`/admin/tahun-ajaran?dibuka=${encodeURIComponent(data.name)}`);
}

export async function updateSemesterDates(_: PeriodActionState, formData: FormData): Promise<PeriodActionState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const parsed = semesterDatesSchema.safeParse({ startDate: formData.get("startDate") ?? "", endDate: formData.get("endDate") ?? "" });
  if (!parsed.success) return { errors: fieldErrors<"startDate" | "endDate">(parsed.error) };

  const semester = await prisma.semester.findUnique({
    where: { id },
    select: { id: true, type: true, status: true, academicYearId: true, academicYear: { select: { name: true, semesters: { select: { id: true, type: true, startDate: true, endDate: true } } } } },
  });
  if (!semester) return { error: "Semester tidak ditemukan." };
  if (semester.status === "ARCHIVED") return { error: "Semester yang sudah diarsipkan tidak bisa diubah." };

  const startDate = parseDay(parsed.data.startDate);
  const endDate = parseDay(parsed.data.endDate);
  const sibling = semester.academicYear.semesters.find((s) => s.id !== id);
  if (sibling && semester.type === "GANJIL" && endDate >= sibling.startDate) {
    return { errors: { endDate: "Harus selesai sebelum semester genap dimulai." } };
  }
  if (sibling && semester.type === "GENAP" && startDate <= sibling.endDate) {
    return { errors: { startDate: "Harus mulai setelah semester ganjil selesai." } };
  }

  const ganjil = semester.type === "GANJIL" ? { startDate, endDate } : sibling;
  const genap = semester.type === "GENAP" ? { startDate, endDate } : sibling;
  await prisma.$transaction([
    prisma.semester.update({ where: { id }, data: { startDate, endDate } }),
    prisma.academicYear.update({
      where: { id: semester.academicYearId },
      data: { startDate: ganjil?.startDate ?? startDate, endDate: genap?.endDate ?? endDate },
    }),
  ]);
  const label = semesterLabel({ type: semester.type, academicYear: semester.academicYear });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "semester.update_dates",
    entityType: "Semester",
    entityId: id,
    summary: `Mengubah tanggal ${label} menjadi ${formatDayRange(startDate, endDate)}`,
  });
  refresh();
  return { done: true };
}

export async function activateSemester(_: PeriodActionState, formData: FormData): Promise<PeriodActionState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const target = await prisma.semester.findUnique({
    where: { id },
    select: { id: true, type: true, status: true, academicYearId: true, academicYear: { select: { name: true } } },
  });
  if (!target) return { error: "Semester tidak ditemukan." };
  if (target.status !== "PLANNED") return { error: "Hanya semester yang belum berjalan yang bisa diaktifkan." };
  if (target.type === "GENAP") {
    const ganjil = await prisma.semester.findFirst({ where: { academicYearId: target.academicYearId, type: "GANJIL" }, select: { status: true } });
    if (ganjil?.status === "PLANNED") return { error: "Aktifkan semester ganjil tahun ini lebih dulu." };
  }

  const previous = await prisma.semester.findFirst({ where: { status: "ACTIVE" }, select: { id: true } });
  await prisma.$transaction([
    prisma.semester.updateMany({ where: { status: "ACTIVE" }, data: { status: "ARCHIVED" } }),
    // Semester tahun lama yang belum sempat berjalan ikut diarsipkan
    prisma.semester.updateMany({
      where: { status: "PLANNED", academicYear: { status: "ACTIVE" }, academicYearId: { not: target.academicYearId } },
      data: { status: "ARCHIVED" },
    }),
    prisma.academicYear.updateMany({ where: { status: "ACTIVE", id: { not: target.academicYearId } }, data: { status: "ARCHIVED" } }),
    prisma.semester.update({ where: { id }, data: { status: "ACTIVE" } }),
    prisma.academicYear.update({ where: { id: target.academicYearId }, data: { status: "ACTIVE" } }),
  ]);
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "semester.activate",
    entityType: "Semester",
    entityId: id,
    summary: `Mengaktifkan ${semesterLabel({ type: target.type, academicYear: target.academicYear })}`,
    metadata: { previousSemesterId: previous?.id ?? null },
  });
  refresh();
  return { done: true };
}
