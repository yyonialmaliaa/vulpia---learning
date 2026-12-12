import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import Link from "next/link";
import { Foxy } from "@/components/brand/foxy";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ASSESSMENT_TYPE } from "@/lib/assessments";
import { getTimetable, getUpcomingExams, type TimetableCourse } from "@/lib/data/timetable";
import { addDays, DAY_NAMES, formatDay, formatDayRange, formatShortDay, formatTime, wibDate } from "@/lib/datetime";
import { EVENT_TYPE } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES, SOFT_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

const clock = (time: string) => time.replace(":", ".");

export async function TimetablePage({ role, courses, query }: { role: "SISWA" | "GURU"; courses: TimetableCourse[]; query: Record<string, string | string[] | undefined> }) {
  const raw = Number(query.pekan);
  const offset = Number.isInteger(raw) ? Math.max(-12, Math.min(26, raw)) : 0;
  const base = role === "SISWA" ? "/siswa/jadwal" : "/guru/jadwal";
  const now = new Date();
  const today = wibDate(now);
  const [{ days, monday, saturday, current }, exams, events] = await Promise.all([
    getTimetable(role, courses, offset, now),
    getUpcomingExams(courses.map((c) => c.id), now),
    prisma.academicEvent.findMany({
      where: { endDate: { gte: today }, startDate: { lte: addDays(today, 45) } },
      orderBy: { startDate: "asc" },
      take: 6,
      select: { id: true, title: true, type: true, startDate: true, endDate: true },
    }),
  ]);
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const weekly = courses.reduce((sum, c) => sum + c.slots.length, 0);

  return (
    <>
      <PageHeader
        title={role === "SISWA" ? "Jadwal" : "Jadwal Mengajar"}
        description={
          role === "SISWA"
            ? "Pelajaran per hari, tenggat tugas, kuis, dan ujian dalam satu pekan."
            : `${weekly} pertemuan per pekan di ${courses.length} kelas. Tenggat, kuis, dan jadwal ujian kelasmu ikut tampil.`
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <ButtonLink href={`${base}?pekan=${offset - 1}`} variant="outline" size="icon-sm" aria-label="Pekan sebelumnya">
          <ChevronLeft aria-hidden />
        </ButtonLink>
        <p className="min-w-44 text-center font-display text-sm font-bold">{formatDayRange(monday, saturday)}</p>
        <ButtonLink href={`${base}?pekan=${offset + 1}`} variant="outline" size="icon-sm" aria-label="Pekan berikutnya">
          <ChevronRight aria-hidden />
        </ButtonLink>
        {!current && (
          <ButtonLink href={base} variant="ghost" size="sm">
            Kembali ke pekan ini
          </ButtonLink>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          {courses.length === 0 ? (
            <Card>
              <EmptyState title="Belum ada jadwal" description={role === "SISWA" ? "Kamu belum masuk rombel di semester ini." : "Kamu belum punya kelas yang diampu di semester ini."} />
            </Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {days.map((day) => (
                <section
                  key={day.key}
                  aria-label={`${DAY_NAMES[day.date.getUTCDay()]}, ${formatDay(day.date)}`}
                  className={cn("rounded-2xl bg-white p-4 shadow-card", day.today && "ring-2 ring-ink")}
                >
                  <header className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-extrabold">
                      {DAY_NAMES[day.date.getUTCDay()]} <span className="font-semibold text-ink-muted">{formatShortDay(day.date)}</span>
                    </h2>
                    {day.today && <Badge tone="dark">Hari ini</Badge>}
                  </header>
                  {day.holiday && (
                    <div className="mb-2 flex items-center gap-2.5 rounded-2xl bg-peach-100 p-3 text-sm">
                      <Foxy variant="sleep" alt="" sizes="56px" className="h-9 w-auto shrink-0" />
                      <span>
                        <span className="block font-semibold">{day.holiday}</span>
                        <span className="text-xs text-ink-soft">Tidak ada pelajaran reguler.</span>
                      </span>
                    </div>
                  )}
                  {day.lessons.length > 0 && (
                    <ol className="space-y-2">
                      {day.lessons.map((lesson) => (
                        <li key={lesson.key}>
                          <Link
                            href={`/${role === "SISWA" ? "siswa" : "guru"}/kelas/${lesson.courseId}`}
                            className="relative block overflow-hidden rounded-2xl bg-canvas p-3 pl-4 transition hover:bg-primary-50"
                          >
                            <span className={cn("absolute inset-y-0 left-0 w-1", CARD_TONES[subjectStyle(lesson.code).tone].accent)} aria-hidden />
                            <span className="block text-xs font-semibold text-ink-soft tabular-nums">
                              {clock(lesson.startTime)} - {clock(lesson.endTime)}
                            </span>
                            <span className="block font-display text-sm leading-snug font-bold">{lesson.subject}</span>
                            <span className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                              <span className="wrap-break-word">{lesson.detail}</span>
                              {lesson.room && (
                                <span className="inline-flex items-center gap-0.5">
                                  <MapPin className="size-3" aria-hidden />
                                  {lesson.room}
                                </span>
                              )}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ol>
                  )}
                  {day.agenda.length > 0 && (
                    <ul className={cn("space-y-1.5", day.lessons.length > 0 && "mt-3 border-t border-line pt-3")}>
                      {day.agenda.map((item) => {
                        const content = (
                          <>
                            <span className={cn("shrink-0 rounded-full px-2 py-0.5 font-display text-[11px] font-semibold", SOFT_TONES[item.tone])}>{item.label}</span>
                            <span className="min-w-0 flex-1 text-xs leading-snug">
                              {item.title}
                              {item.time && <span className="text-ink-muted"> · {item.time}</span>}
                            </span>
                          </>
                        );
                        return (
                          <li key={item.key}>
                            {item.href ? (
                              <Link href={item.href} className="flex items-start gap-2 rounded-xl p-1 transition hover:bg-canvas">
                                {content}
                              </Link>
                            ) : (
                              <div className="flex items-start gap-2 p-1">{content}</div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {!day.holiday && day.lessons.length === 0 && day.agenda.length === 0 && <p className="text-sm text-ink-muted">Tidak ada jadwal.</p>}
                </section>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-4">
          {exams && (
            <Card>
              <CardHeader title={exams.name} description={`${ASSESSMENT_TYPE[exams.type].short}, ${formatDayRange(exams.startDate, exams.endDate)}`} />
              <ol className="space-y-2">
                {exams.slots.map((slot) => {
                  const course = courseById.get(slot.courseId)!;
                  const published = slot.assessment?.status === "PUBLISHED";
                  const href =
                    role === "GURU"
                      ? slot.assessment
                        ? `/guru/ujian/${slot.assessment.id}`
                        : `/guru/kelas/${slot.courseId}/kuis/baru?slot=${slot.id}`
                      : published
                        ? `/siswa/ujian/${slot.assessment!.id}`
                        : null;
                  const body = (
                    <>
                      <span className="w-16 shrink-0 text-xs">
                        <span className="block font-display font-bold">{formatShortDay(wibDate(slot.startsAt))}</span>
                        <span className="text-ink-muted tabular-nums">{formatTime(slot.startsAt)}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-break-word text-sm font-semibold">{course.subject}</span>
                        <span className="block wrap-break-word text-xs text-ink-muted">
                          {role === "GURU" ? course.detail : `sampai ${formatTime(slot.endsAt)}`}
                          {slot.room && ` · ${slot.room}`}
                        </span>
                      </span>
                      {role === "GURU" && (
                        <Badge tone={published ? "lime" : slot.assessment ? "amber" : "peach"} className="shrink-0">
                          {published ? "Soal terbit" : slot.assessment ? "Draf" : "Siapkan soal"}
                        </Badge>
                      )}
                    </>
                  );
                  return (
                    <li key={slot.id}>
                      {href ? (
                        <Link href={href} className="flex items-center gap-3 rounded-2xl bg-canvas p-3 transition hover:bg-primary-50">
                          {body}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 rounded-2xl bg-canvas p-3">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </Card>
          )}
          <Card>
            <CardHeader title="Agenda sekolah" description="Enam pekan ke depan" />
            {events.length === 0 ? (
              <p className="text-sm text-ink-muted">Tidak ada agenda.</p>
            ) : (
              <ul className="space-y-2.5">
                {events.map((event) => (
                  <li key={event.id} className="flex items-start gap-3">
                    <Badge tone={EVENT_TYPE[event.type].tone} className="mt-0.5 shrink-0">
                      {EVENT_TYPE[event.type].label}
                    </Badge>
                    <span className="min-w-0 text-sm">
                      <span className="block font-semibold">{event.title}</span>
                      <span className="text-xs text-ink-muted">
                        {event.startDate.getTime() === event.endDate.getTime() ? formatDay(event.startDate) : formatDayRange(event.startDate, event.endDate)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
