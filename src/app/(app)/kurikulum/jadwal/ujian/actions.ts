"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseDay } from "@/lib/admin/periods";
import { ASSESSMENT_TYPE } from "@/lib/assessments";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { formatDateTime, formatDayRange, formatTime, parseWibDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

type PeriodField = "name" | "type" | "startDate" | "endDate";
export type PeriodState = { errors?: Partial<Record<PeriodField, string>>; error?: string; message?: string } | undefined;
export type ExamSlotState = { error?: string; message?: string } | undefined;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pilih tanggal.");
const periodSchema = z
  .object({
    name: z.string().trim().min(3, "Nama periode minimal 3 huruf.").max(120, "Nama terlalu panjang."),
    type: z.enum(["MIDTERM", "FINAL"], "Pilih jenis ujian."),
    startDate: day,
    endDate: day,
  })
  .refine((d) => d.startDate <= d.endDate, { path: ["endDate"], message: "Tanggal selesai tidak boleh sebelum tanggal mulai." });

const time = /^([01]\d|2[0-3]):[0-5]\d$/;

async function editablePeriod(periodId: string) {
  return prisma.examPeriod.findFirst({
    where: { id: periodId, semester: { status: { not: "ARCHIVED" } } },
    select: { id: true, name: true, type: true, startDate: true, endDate: true, semesterId: true, semester: { select: { academicYearId: true, startDate: true, endDate: true } } },
  });
}

/** Pekan ujian ikut dicatat di kalender supaya pelajaran reguler di hari itu tidak tampil di jadwal */
async function syncCalendar(before: { name: string; startDate: Date; endDate: Date } | null, after: { name: string; startDate: Date; endDate: Date; academicYearId: string } | null, userId: string) {
  if (before) await prisma.academicEvent.deleteMany({ where: { type: "UJIAN", title: before.name, startDate: before.startDate, endDate: before.endDate } });
  if (after) {
    await prisma.academicEvent.create({
      data: { academicYearId: after.academicYearId, title: after.name, type: "UJIAN", startDate: after.startDate, endDate: after.endDate, description: "Jadwal per kelas ada di menu Jadwal.", createdById: userId },
    });
  }
}

export async function savePeriod(_: PeriodState, formData: FormData): Promise<PeriodState> {
  const user = await requireRole("KURIKULUM");
  const periodId = String(formData.get("periodId") ?? "");
  const existing = periodId ? await editablePeriod(periodId) : null;
  if (periodId && !existing) return { error: "Periode ujian tidak ditemukan." };
  const semester = existing
    ? { id: existing.semesterId, ...existing.semester }
    : await prisma.semester.findFirst({ where: { id: String(formData.get("semesterId") ?? ""), status: { not: "ARCHIVED" } }, select: { id: true, academicYearId: true, startDate: true, endDate: true } });
  if (!semester) return { error: "Semester tidak ditemukan atau sudah diarsipkan." };

  const parsed = periodSchema.safeParse(Object.fromEntries(["name", "type", "startDate", "endDate"].map((k) => [k, formData.get(k) ?? ""])));
  if (!parsed.success) return { errors: fieldErrors<PeriodField>(parsed.error) };
  const data = parsed.data;
  const startDate = parseDay(data.startDate);
  const endDate = parseDay(data.endDate);
  if (startDate < semester.startDate || endDate > semester.endDate) return { errors: { startDate: `Tanggal harus di dalam semester (${formatDayRange(semester.startDate, semester.endDate)}).` } };

  if (existing) {
    const firstMoment = parseWibDateTime(`${data.startDate}T00:00`)!;
    const afterLast = new Date(parseWibDateTime(`${data.endDate}T00:00`)!.getTime() + 86_400_000);
    const outside = await prisma.examSlot.count({ where: { examPeriodId: existing.id, OR: [{ startsAt: { lt: firstMoment } }, { startsAt: { gte: afterLast } }] } });
    if (outside) return { errors: { endDate: `${outside} jadwal ujian berada di luar tanggal baru. Pindahkan dulu jadwalnya.` } };
    if (data.type !== existing.type && (await prisma.examSlot.count({ where: { examPeriodId: existing.id, assessment: { isNot: null } } }))) {
      return { errors: { type: "Guru sudah menyiapkan soal untuk periode ini, jenisnya tidak bisa diganti." } };
    }
    await prisma.examPeriod.update({ where: { id: existing.id }, data: { name: data.name, type: data.type, startDate, endDate } });
    await syncCalendar(existing, { name: data.name, startDate, endDate, academicYearId: semester.academicYearId }, user.id);
    redirect(`/kurikulum/jadwal/ujian?periode=${existing.id}&disimpan=ubah`);
  }

  const created = await prisma.examPeriod.create({ data: { semesterId: semester.id, name: data.name, type: data.type, startDate, endDate }, select: { id: true } });
  if (formData.get("addToCalendar") === "on") await syncCalendar(null, { name: data.name, startDate, endDate, academicYearId: semester.academicYearId }, user.id);
  await writeAudit({ actorId: user.id, actorRole: "KURIKULUM", action: "exam.period.create", entityType: "ExamPeriod", entityId: created.id, summary: `Membuat periode ${data.name}` });
  redirect(`/kurikulum/jadwal/ujian?periode=${created.id}&disimpan=baru`);
}

export async function deletePeriod(_: PeriodState, formData: FormData): Promise<PeriodState> {
  const user = await requireRole("KURIKULUM");
  const period = await editablePeriod(String(formData.get("periodId") ?? ""));
  if (!period) return { error: "Periode ujian tidak ditemukan." };
  const linked = await prisma.examSlot.count({ where: { examPeriodId: period.id, assessment: { isNot: null } } });
  if (linked) return { error: `${linked} jadwal sudah dipakai guru untuk menyiapkan soal. Periode ini tidak bisa dihapus.` };
  await prisma.examPeriod.delete({ where: { id: period.id } });
  await syncCalendar(period, null, user.id);
  await writeAudit({ actorId: user.id, actorRole: "KURIKULUM", action: "exam.period.delete", entityType: "ExamPeriod", entityId: period.id, summary: `Menghapus periode ${period.name}` });
  redirect("/kurikulum/jadwal/ujian?disimpan=hapus");
}

export async function saveExamSlot(_: ExamSlotState, formData: FormData): Promise<ExamSlotState> {
  await requireRole("KURIKULUM");
  const period = await editablePeriod(String(formData.get("periodId") ?? ""));
  if (!period) return { error: "Periode ujian tidak ditemukan." };
  const course = await prisma.course.findFirst({
    where: { id: String(formData.get("courseId") ?? ""), semesterId: period.semesterId },
    select: { id: true, classGroupId: true, subject: { select: { name: true } }, classGroup: { select: { name: true, room: true } }, teacher: { select: { userId: true } } },
  });
  if (!course) return { error: "Mapel tidak ditemukan di semester ini." };

  const date = String(formData.get("date") ?? "");
  const start = String(formData.get("startTime") ?? "");
  const end = String(formData.get("endTime") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pilih tanggal ujian." };
  if (!time.test(start) || !time.test(end)) return { error: "Isi jam mulai dan selesai." };
  if (end <= start) return { error: "Jam selesai harus setelah jam mulai." };
  const day = parseDay(date);
  if (day < period.startDate || day > period.endDate) return { error: "Tanggal harus di dalam periode ujian." };
  const startsAt = parseWibDateTime(`${date}T${start}`)!;
  const endsAt = parseWibDateTime(`${date}T${end}`)!;
  const room = String(formData.get("room") ?? "").trim().slice(0, 40) || course.classGroup.room || null;

  const others = await prisma.examSlot.findMany({
    where: { examPeriodId: period.id, courseId: { not: course.id }, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
    select: { room: true, course: { select: { classGroupId: true, subject: { select: { name: true } }, classGroup: { select: { name: true } } } } },
  });
  for (const other of others) {
    if (other.course.classGroupId === course.classGroupId) return { error: `Bentrok: ${course.classGroup.name} sudah ujian ${other.course.subject.name} di jam itu.` };
    if (room && other.room === room) return { error: `Bentrok ruang: ${room} dipakai ${other.course.classGroup.name} untuk ${other.course.subject.name}.` };
  }

  const existing = await prisma.examSlot.findUnique({
    where: { examPeriodId_courseId: { examPeriodId: period.id, courseId: course.id } },
    select: { id: true, startsAt: true, endsAt: true, assessment: { select: { id: true, durationMinutes: true, showResults: true, _count: { select: { attempts: true } } } } },
  });
  const moved = !existing || existing.startsAt.getTime() !== startsAt.getTime() || existing.endsAt.getTime() !== endsAt.getTime();
  if (moved && existing?.assessment?._count.attempts) return { error: "Siswa sudah mulai mengerjakan ujian ini, jadwalnya tidak bisa dipindah." };

  await prisma.$transaction(async (tx) => {
    await tx.examSlot.upsert({
      where: { examPeriodId_courseId: { examPeriodId: period.id, courseId: course.id } },
      create: { examPeriodId: period.id, courseId: course.id, startsAt, endsAt, room },
      update: { startsAt, endsAt, room },
    });
    const assessment = existing?.assessment;
    if (assessment && moved) {
      const window = Math.round((endsAt.getTime() - startsAt.getTime()) / 60_000);
      await tx.assessment.update({
        where: { id: assessment.id },
        data: {
          opensAt: startsAt,
          closesAt: endsAt,
          durationMinutes: Math.min(assessment.durationMinutes, window),
          ...(assessment.showResults === "AFTER_CLOSE" ? { resultsReleasedAt: endsAt } : {}),
        },
      });
    }
  });
  if (moved && existing) {
    await prisma.notification.create({
      data: {
        userId: course.teacher.userId,
        type: "SCHEDULE",
        title: `Jadwal ${period.name} berubah`,
        body: `${course.subject.name} ${course.classGroup.name}: ${formatDateTime(startsAt)} sampai ${formatTime(endsAt)}${existing.assessment ? ". Waktu soal ikut disesuaikan." : ""}`,
        link: "/guru/jadwal",
      },
    });
  }
  refresh();
  return { message: "Tersimpan" };
}

export async function clearExamSlot(_: ExamSlotState, formData: FormData): Promise<ExamSlotState> {
  await requireRole("KURIKULUM");
  const period = await editablePeriod(String(formData.get("periodId") ?? ""));
  if (!period) return { error: "Periode ujian tidak ditemukan." };
  const slot = await prisma.examSlot.findUnique({
    where: { examPeriodId_courseId: { examPeriodId: period.id, courseId: String(formData.get("courseId") ?? "") } },
    select: { id: true, assessment: { select: { _count: { select: { attempts: true } } } }, course: { select: { subject: { select: { name: true } }, classGroup: { select: { name: true } }, teacher: { select: { userId: true } } } } },
  });
  if (!slot) return { error: "Jadwal tidak ditemukan." };
  if (slot.assessment?._count.attempts) return { error: "Siswa sudah mengerjakan ujian ini, jadwalnya tidak bisa dihapus." };
  await prisma.examSlot.delete({ where: { id: slot.id } });
  if (slot.assessment) {
    await prisma.notification.create({
      data: {
        userId: slot.course.teacher.userId,
        type: "SCHEDULE",
        title: `Jadwal ${period.name} dibatalkan`,
        body: `${slot.course.subject.name} ${slot.course.classGroup.name}. Soal yang sudah disiapkan tetap ada, atur waktunya sendiri atau tunggu jadwal baru.`,
        link: "/guru/jadwal",
      },
    });
  }
  refresh();
  return { message: "Jadwal dihapus" };
}

export async function announceSchedule(_: PeriodState, formData: FormData): Promise<PeriodState> {
  const user = await requireRole("KURIKULUM");
  const period = await editablePeriod(String(formData.get("periodId") ?? ""));
  if (!period) return { error: "Periode ujian tidak ditemukan." };
  const slots = await prisma.examSlot.findMany({
    where: { examPeriodId: period.id },
    select: { course: { select: { classGroupId: true, teacher: { select: { userId: true } } } } },
  });
  if (slots.length === 0) return { error: "Belum ada jadwal yang bisa diumumkan." };
  const teacherIds = [...new Set(slots.map((s) => s.course.teacher.userId))];
  const students = await prisma.classEnrollment.findMany({
    where: { classGroupId: { in: [...new Set(slots.map((s) => s.course.classGroupId))] }, academicYearId: period.semester.academicYearId, student: { status: "AKTIF" } },
    select: { student: { select: { userId: true } } },
  });
  const title = `Jadwal ${period.name} sudah keluar`;
  const body = `${ASSESSMENT_TYPE[period.type].short}, ${formatDayRange(period.startDate, period.endDate)}. Cek jadwal per mapel di menu Jadwal.`;
  await prisma.notification.createMany({
    data: [
      ...teacherIds.map((userId) => ({ userId, type: "SCHEDULE" as const, title, body, link: "/guru/jadwal" })),
      ...students.map((s) => ({ userId: s.student.userId, type: "SCHEDULE" as const, title, body, link: "/siswa/jadwal" })),
    ],
  });
  await writeAudit({ actorId: user.id, actorRole: "KURIKULUM", action: "exam.period.announce", entityType: "ExamPeriod", entityId: period.id, summary: `Mengumumkan jadwal ${period.name}` });
  return { message: `Notifikasi terkirim ke ${teacherIds.length} guru dan ${students.length} siswa.` };
}
