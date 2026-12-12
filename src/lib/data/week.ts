import "server-only";
import type { ScheduleEntry } from "@/components/dashboard/schedule-list";
import { addDays, startOfWeek, wibDate } from "@/lib/datetime";
import { getNonTeachingDayLabels } from "@/lib/data/calendar";

const SHORT_DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const dayKey = (date: Date) => date.toISOString().slice(0, 10);

export type DayMark = "class" | "deadline" | "exam";

export type WeekDay = {
  key: string;
  short: string;
  date: number;
  today: boolean;
  holiday: string | null;
  marks: DayMark[];
  entries: ScheduleEntry[];
};

/** Pekan yang ditampilkan: pekan ini, atau pekan depan kalau hari ini Minggu */
export function displayWeek(now: Date = new Date()) {
  const today = wibDate(now);
  const monday = today.getUTCDay() === 0 ? addDays(today, 1) : startOfWeek(today);
  return { today, monday, days: Array.from({ length: 6 }, (_, i) => addDays(monday, i)) };
}

export async function buildWeek<T extends { dayOfWeek: number; startTime: string }>(
  slots: T[],
  toEntry: (slot: T, date: Date) => ScheduleEntry,
  marksFor: (date: Date) => DayMark[] = () => [],
  now: Date = new Date(),
) {
  const { today, monday, days } = displayWeek(now);
  const holidays = await getNonTeachingDayLabels(monday, addDays(monday, 5));

  const week: WeekDay[] = days.map((date) => {
    const holiday = holidays.get(dayKey(date)) ?? null;
    const entries = holiday
      ? []
      : slots
          .filter((slot) => slot.dayOfWeek === date.getUTCDay())
          .sort((a, b) => a.startTime.localeCompare(b.startTime))
          .map((slot) => toEntry(slot, date));
    const marks = new Set<DayMark>(entries.length ? ["class"] : []);
    for (const mark of marksFor(date)) marks.add(mark);
    return {
      key: dayKey(date),
      short: SHORT_DAYS[date.getUTCDay()],
      date: date.getUTCDate(),
      today: date.getTime() === today.getTime(),
      holiday,
      marks: [...marks],
      entries,
    };
  });

  const todayIndex = week.findIndex((day) => day.today);
  return {
    days: week,
    initial: todayIndex >= 0 ? todayIndex : 0,
    monthLabel: new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(days[0]),
  };
}

export const sameDay = (a: Date, b: Date) => dayKey(wibDate(a)) === dayKey(b);
