import "server-only";
import { ASSESSMENT_TYPE } from "@/lib/assessments";
import { getNonTeachingDayLabels } from "@/lib/data/calendar";
import { addDays, formatTime, startOfWeek, wibDate } from "@/lib/datetime";
import { EVENT_TYPE } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import type { Tone } from "@/lib/tones";

export type TimetableCourse = {
  id: string;
  code: string;
  subject: string;
  /** Guru untuk siswa, rombel untuk guru */
  detail: string;
  slots: { id: string; dayOfWeek: number; startTime: string; endTime: string; room: string | null }[];
};

/** sort: kunci urut di dalam hari, jam mulai atau "00" untuk kegiatan seharian */
export type AgendaItem = { key: string; label: string; title: string; time: string | null; tone: Tone; href: string | null; sort: string };

export type TimetableDay = {
  key: string;
  date: Date;
  today: boolean;
  holiday: string | null;
  lessons: { key: string; code: string; subject: string; detail: string; startTime: string; endTime: string; room: string | null; courseId: string }[];
  agenda: AgendaItem[];
};

const dayKey = (date: Date) => date.toISOString().slice(0, 10);
const wibDayKey = (at: Date) => dayKey(wibDate(at));

/**
 * Satu pekan jadwal: pelajaran dari jadwal kurikulum, hari libur atau ujian dari kalender,
 * lalu tenggat tugas, kuis, slot ujian, dan kegiatan sekolah sebagai agenda harian.
 */
export async function getTimetable(role: "SISWA" | "GURU", courses: TimetableCourse[], weekOffset: number, now = new Date()) {
  const today = wibDate(now);
  const monday = addDays(startOfWeek(today.getUTCDay() === 0 ? addDays(today, 1) : today), weekOffset * 7);
  const saturday = addDays(monday, 5);
  const from = new Date(monday.getTime() - 7 * 3600_000);
  const to = new Date(addDays(monday, 7).getTime() - 7 * 3600_000);
  const courseIds = courses.map((c) => c.id);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const base = role === "SISWA" ? "/siswa" : "/guru";

  const [holidays, events, assignments, quizzes, slots] = await Promise.all([
    getNonTeachingDayLabels(monday, saturday),
    prisma.academicEvent.findMany({
      where: { type: { in: ["KEGIATAN", "PENILAIAN", "LAINNYA"] }, startDate: { lte: saturday }, endDate: { gte: monday } },
      select: { id: true, title: true, type: true, startDate: true, endDate: true },
    }),
    prisma.assignment.findMany({
      where: { courseId: { in: courseIds }, status: "PUBLISHED", dueAt: { gte: from, lt: to } },
      select: { id: true, title: true, dueAt: true, courseId: true },
    }),
    prisma.assessment.findMany({
      where: { courseId: { in: courseIds }, status: "PUBLISHED", examSlotId: null, OR: [{ opensAt: { gte: from, lt: to } }, { closesAt: { gte: from, lt: to } }] },
      select: { id: true, title: true, opensAt: true, closesAt: true, courseId: true },
    }),
    prisma.examSlot.findMany({
      where: { courseId: { in: courseIds }, startsAt: { gte: from, lt: to } },
      select: { id: true, startsAt: true, endsAt: true, room: true, courseId: true, examPeriod: { select: { type: true } }, assessment: { select: { id: true, status: true } } },
    }),
  ]);

  const days: TimetableDay[] = Array.from({ length: 6 }, (_, i) => {
    const date = addDays(monday, i);
    const key = dayKey(date);
    const holiday = holidays.get(key) ?? null;
    const lessons = holiday
      ? []
      : courses
          .flatMap((course) => course.slots.filter((s) => s.dayOfWeek === date.getUTCDay()).map((s) => ({ ...s, course })))
          .sort((a, b) => a.startTime.localeCompare(b.startTime))
          .map((s) => ({ key: s.id, code: s.course.code, subject: s.course.subject, detail: s.course.detail, startTime: s.startTime, endTime: s.endTime, room: s.room, courseId: s.course.id }));

    const agenda: AgendaItem[] = [];
    for (const slot of slots.filter((s) => wibDayKey(s.startsAt) === key)) {
      const course = courseById.get(slot.courseId)!;
      const ready = slot.assessment?.status === "PUBLISHED";
      agenda.push({
        key: `ujian-${slot.id}`,
        label: ASSESSMENT_TYPE[slot.examPeriod.type].short,
        title: `${course.subject}${role === "GURU" ? ` ${course.detail}` : ""}${slot.room ? `, ${slot.room}` : ""}`,
        time: `${formatTime(slot.startsAt)} - ${formatTime(slot.endsAt)}`,
        tone: "violet",
        href: slot.assessment && (role === "GURU" || ready) ? `${base}/ujian/${slot.assessment.id}` : role === "GURU" ? `/guru/kelas/${slot.courseId}/kuis/baru?slot=${slot.id}` : null,
        sort: formatTime(slot.startsAt),
      });
    }
    for (const quiz of quizzes) {
      const opens = wibDayKey(quiz.opensAt) === key;
      const closes = wibDayKey(quiz.closesAt) === key;
      if (!opens && !closes) continue;
      agenda.push({
        key: `kuis-${quiz.id}`,
        label: opens && closes ? "Kuis" : opens ? "Kuis dibuka" : "Kuis ditutup",
        title: `${quiz.title} · ${courseById.get(quiz.courseId)?.subject}`,
        time: formatTime(opens ? quiz.opensAt : quiz.closesAt),
        tone: "periwinkle",
        href: `${base}/ujian/${quiz.id}`,
        sort: formatTime(opens ? quiz.opensAt : quiz.closesAt),
      });
    }
    for (const task of assignments.filter((a) => wibDayKey(a.dueAt) === key)) {
      agenda.push({
        key: `tugas-${task.id}`,
        label: "Tenggat tugas",
        title: `${task.title} · ${courseById.get(task.courseId)?.subject}`,
        time: formatTime(task.dueAt),
        tone: "red",
        href: `${base}/tugas/${task.id}`,
        sort: formatTime(task.dueAt),
      });
    }
    for (const event of events.filter((e) => e.startDate <= date && e.endDate >= date)) {
      agenda.push({ key: `acara-${event.id}`, label: EVENT_TYPE[event.type].label, title: event.title, time: null, tone: EVENT_TYPE[event.type].tone, href: null, sort: "00" });
    }
    agenda.sort((a, b) => a.sort.localeCompare(b.sort));

    return { key, date, today: date.getTime() === today.getTime(), holiday, lessons, agenda };
  });

  return { days, monday, saturday, current: weekOffset === 0 };
}

/** Periode ujian terdekat beserta slot untuk kelas-kelas ini */
export async function getUpcomingExams(courseIds: string[], now = new Date()) {
  const period = await prisma.examPeriod.findFirst({
    where: { endDate: { gte: wibDate(now) }, slots: { some: { courseId: { in: courseIds } } } },
    orderBy: { startDate: "asc" },
    select: {
      id: true,
      name: true,
      type: true,
      startDate: true,
      endDate: true,
      slots: {
        where: { courseId: { in: courseIds } },
        orderBy: { startsAt: "asc" },
        select: { id: true, courseId: true, startsAt: true, endsAt: true, room: true, assessment: { select: { id: true, status: true } } },
      },
    },
  });
  return period;
}
