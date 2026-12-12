"use server";

import { refresh } from "next/cache";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { clock, slotSchema, type SlotField } from "@/lib/curriculum/schedule";
import { DAY_NAMES } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

export type SlotFormState = { errors?: Partial<Record<SlotField, string>>; error?: string; message?: string } | undefined;
export type SlotDeleteState = { error?: string } | undefined;

export async function addSlot(_: SlotFormState, formData: FormData): Promise<SlotFormState> {
  const user = await requireRole("KURIKULUM");
  const parsed = slotSchema.safeParse({
    courseId: formData.get("courseId") ?? "",
    dayOfWeek: formData.get("dayOfWeek") ?? "",
    startTime: formData.get("startTime") ?? "",
    endTime: formData.get("endTime") ?? "",
    room: formData.get("room") ?? "",
  });
  if (!parsed.success) return { errors: fieldErrors<SlotField>(parsed.error) };
  const data = parsed.data;

  const course = await prisma.course.findUnique({
    where: { id: data.courseId },
    select: {
      id: true,
      semesterId: true,
      teacherId: true,
      classGroupId: true,
      semester: { select: { status: true } },
      subject: { select: { name: true } },
      classGroup: { select: { name: true, room: true } },
      teacher: { select: { user: { select: { name: true } } } },
    },
  });
  if (!course || course.semester.status === "ARCHIVED") return { error: "Kelas tidak ditemukan atau semesternya sudah diarsipkan." };
  const room = data.room ?? course.classGroup.room ?? null;

  // Jadwal lain di semester yang sama, hari yang sama, dan jamnya beririsan
  const overlapping = await prisma.scheduleSlot.findMany({
    where: { dayOfWeek: data.dayOfWeek, startTime: { lt: data.endTime }, endTime: { gt: data.startTime }, course: { semesterId: course.semesterId } },
    select: {
      room: true,
      startTime: true,
      endTime: true,
      course: { select: { teacherId: true, classGroupId: true, subject: { select: { name: true } }, classGroup: { select: { name: true } } } },
    },
  });
  const day = DAY_NAMES[data.dayOfWeek];
  for (const other of overlapping) {
    const when = `${day} ${clock(other.startTime)} - ${clock(other.endTime)}`;
    if (other.course.classGroupId === course.classGroupId) {
      return { error: `Bentrok rombel: ${course.classGroup.name} sudah ada ${other.course.subject.name} pada ${when}.` };
    }
    if (other.course.teacherId === course.teacherId) {
      return { error: `Bentrok guru: ${course.teacher.user.name} mengajar ${other.course.subject.name} di ${other.course.classGroup.name} pada ${when}.` };
    }
    if (room && other.room === room) {
      return { error: `Bentrok ruang: ${room} dipakai ${other.course.classGroup.name} (${other.course.subject.name}) pada ${when}.` };
    }
  }

  const slot = await prisma.scheduleSlot.create({
    data: { courseId: course.id, dayOfWeek: data.dayOfWeek, startTime: data.startTime, endTime: data.endTime, room },
    select: { id: true },
  });
  const summary = `${course.subject.name} ${course.classGroup.name}, ${day} ${clock(data.startTime)} - ${clock(data.endTime)}`;
  await writeAudit({ actorId: user.id, actorRole: "KURIKULUM", action: "schedule.create", entityType: "ScheduleSlot", entityId: slot.id, summary: `Menambah jadwal ${summary}` });
  refresh();
  return { message: `Jadwal ${summary} tersimpan.` };
}

export async function deleteSlot(_: SlotDeleteState, formData: FormData): Promise<SlotDeleteState> {
  const user = await requireRole("KURIKULUM");
  const id = String(formData.get("id") ?? "");
  const slot = await prisma.scheduleSlot.findUnique({
    where: { id },
    select: {
      id: true,
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      course: { select: { semester: { select: { status: true } }, subject: { select: { name: true } }, classGroup: { select: { name: true } } } },
    },
  });
  if (!slot || slot.course.semester.status === "ARCHIVED") return { error: "Jadwal tidak ditemukan atau semesternya sudah diarsipkan." };

  await prisma.scheduleSlot.delete({ where: { id } });
  await writeAudit({
    actorId: user.id,
    actorRole: "KURIKULUM",
    action: "schedule.delete",
    entityType: "ScheduleSlot",
    entityId: id,
    summary: `Menghapus jadwal ${slot.course.subject.name} ${slot.course.classGroup.name}, ${DAY_NAMES[slot.dayOfWeek]} ${clock(slot.startTime)} - ${clock(slot.endTime)}`,
  });
  refresh();
  return {};
}
