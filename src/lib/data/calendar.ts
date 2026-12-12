import "server-only";
import { prisma } from "@/lib/prisma";
import { addDays } from "@/lib/datetime";

const dayKey = (date: Date) => date.toISOString().slice(0, 10);

/** Nama kegiatan per tanggal untuk hari tanpa belajar reguler (libur dan pekan ujian) */
export async function getNonTeachingDayLabels(from: Date, to: Date) {
  const events = await prisma.academicEvent.findMany({
    where: { type: { in: ["LIBUR", "UJIAN"] }, startDate: { lte: to }, endDate: { gte: from } },
    select: { title: true, startDate: true, endDate: true },
    orderBy: { startDate: "asc" },
  });
  const days = new Map<string, string>();
  for (const event of events) {
    for (let d = event.startDate; d <= event.endDate; d = addDays(d, 1)) days.set(dayKey(d), event.title);
  }
  return days;
}
