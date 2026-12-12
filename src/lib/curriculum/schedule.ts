import { z } from "zod";

/** Blok jam pelajaran standar sekolah, satu blok sama dengan 2 JP */
export const SCHEDULE_BLOCKS: [string, string][] = [
  ["07:00", "08:30"],
  ["08:30", "10:00"],
  ["10:15", "11:45"],
  ["12:30", "14:00"],
];

export const SCHOOL_DAYS = [1, 2, 3, 4, 5, 6] as const;

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const minutesBetween = (start: string, end: string) => toMinutes(end) - toMinutes(start);
/** 1 JP = 45 menit */
export const toJp = (minutes: number) => Math.round(minutes / 45);
export const clock = (time: string) => time.replace(":", ".");

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Isi jam dengan format 07:00.");

export const slotSchema = z
  .object({
    courseId: z.string().min(1, "Pilih mapel."),
    dayOfWeek: z.coerce.number().int().min(1, "Pilih hari.").max(6, "Pilih hari."),
    startTime: time,
    endTime: time,
    room: z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? undefined : value), z.string().trim().max(40).optional()),
  })
  .refine((d) => d.startTime < d.endTime, { path: ["endTime"], message: "Jam selesai harus setelah jam mulai." })
  .refine((d) => d.startTime >= "06:00" && d.endTime <= "18:00", { path: ["startTime"], message: "Jadwal harus di antara 06.00 dan 18.00." });

export type SlotField = "courseId" | "dayOfWeek" | "startTime" | "endTime" | "room";

export type SlotForClash = {
  courseId: string;
  teacherId: string;
  classGroupId: string;
  room: string | null;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

export function findScheduleClashes(slots: SlotForClash[]) {
  const clashes: { kind: "guru" | "rombel" | "ruang"; a: SlotForClash; b: SlotForClash }[] = [];
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i];
      const b = slots[j];
      if (a.dayOfWeek !== b.dayOfWeek || !(a.startTime < b.endTime && b.startTime < a.endTime)) continue;
      if (a.teacherId === b.teacherId) clashes.push({ kind: "guru", a, b });
      else if (a.classGroupId === b.classGroupId) clashes.push({ kind: "rombel", a, b });
      else if (a.room && a.room === b.room) clashes.push({ kind: "ruang", a, b });
    }
  }
  return clashes;
}
