import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EventForm, EventItem } from "@/components/curriculum/event-controls";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import type { EventType } from "@/generated/prisma/enums";
import { dayInput } from "@/lib/admin/periods";
import { requireRole } from "@/lib/auth/dal";
import { addDays, formatDayRange, startOfWeek, wibDate } from "@/lib/datetime";
import { EVENT_TYPE, PERIOD_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { SOFT_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Kalender Akademik" };

const monthName = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const monthKey = (date: Date) => date.toISOString().slice(0, 7);
const EVENT_DOT: Record<EventType, string> = {
  KEGIATAN: "bg-primary-400",
  LIBUR: "bg-red-400",
  UJIAN: "bg-periwinkle-400",
  PENILAIAN: "bg-tertiary-400",
  LAINNYA: "bg-slate-400",
};

export default async function AcademicCalendarPage({ searchParams }: PageProps<"/kurikulum/kalender">) {
  await requireRole("KURIKULUM");
  const params = await searchParams;
  const today = wibDate();

  const years = await prisma.academicYear.findMany({
    orderBy: { startDate: "desc" },
    select: { id: true, name: true, status: true, startDate: true, endDate: true },
  });
  const year = years.find((y) => y.id === params.tahun) ?? years.find((y) => y.status === "ACTIVE") ?? years[0];
  if (!year) {
    return (
      <>
        <PageHeader title="Kalender Akademik" />
        <Card>
          <EmptyState title="Belum ada tahun ajaran" />
        </Card>
      </>
    );
  }
  const readOnly = year.status === "ARCHIVED";

  const requested = typeof params.bulan === "string" && /^\d{4}-\d{2}$/.test(params.bulan) ? params.bulan : null;
  const fallback = today >= year.startDate && today <= year.endDate ? monthKey(today) : monthKey(year.startDate);
  const [y, m] = (requested ?? fallback).split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const last = new Date(Date.UTC(y, m, 0));
  const gridStart = startOfWeek(first);
  const gridEnd = addDays(startOfWeek(last), 6);
  const days = Array.from({ length: Math.round((gridEnd.getTime() - gridStart.getTime()) / 86_400_000) + 1 }, (_, i) => addDays(gridStart, i));

  const events = await prisma.academicEvent.findMany({
    where: { academicYearId: year.id, startDate: { lte: gridEnd }, endDate: { gte: gridStart } },
    orderBy: [{ startDate: "asc" }, { title: "asc" }],
    select: { id: true, title: true, type: true, startDate: true, endDate: true, description: true },
  });
  const monthEvents = events.filter((e) => e.startDate <= last && e.endDate >= first);
  const prev = monthKey(new Date(Date.UTC(y, m - 2, 1)));
  const next = monthKey(new Date(Date.UTC(y, m, 1)));
  const href = (changes: Record<string, string>) => `/kurikulum/kalender?${new URLSearchParams({ tahun: year.id, bulan: requested ?? fallback, ...changes })}`;

  return (
    <>
      <PageHeader title="Kalender Akademik" description="Agenda sekolah, libur, ujian, dan batas penilaian. Semua warga sekolah melihat agenda ini di jadwalnya." />

      <div className="mb-6">
        <FilterChips
          label="Pilih tahun ajaran"
          surface="white"
          chips={years.map((yr) => ({
            key: yr.id,
            label: yr.name,
            href: `/kurikulum/kalender?tahun=${yr.id}`,
            active: yr.id === year.id,
            badge: yr.status === "ARCHIVED" ? undefined : PERIOD_STATUS[yr.status].label,
          }))}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-8">
          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-display text-xl font-extrabold capitalize">{monthName.format(first)}</h2>
              <div className="flex gap-1.5">
                <Link href={href({ bulan: prev })} aria-label="Bulan sebelumnya" className="grid size-10 place-items-center rounded-full bg-canvas transition hover:bg-primary-50">
                  <ChevronLeft className="size-5" aria-hidden />
                </Link>
                <Link href={href({ bulan: next })} aria-label="Bulan berikutnya" className="grid size-10 place-items-center rounded-full bg-canvas transition hover:bg-primary-50">
                  <ChevronRight className="size-5" aria-hidden />
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="presentation">
              {WEEKDAYS.map((d) => (
                <p key={d} className="pb-1 text-center font-display text-[11px] font-bold text-ink-muted">
                  {d}
                </p>
              ))}
              {days.map((day) => {
                const inMonth = day.getUTCMonth() === m - 1;
                const isToday = day.getTime() === today.getTime();
                const dayEvents = events.filter((e) => e.startDate <= day && e.endDate >= day);
                const weekend = day.getUTCDay() === 0;
                return (
                  <div
                    key={day.toISOString()}
                    className={cn("min-h-14 rounded-xl p-1.5 sm:min-h-24 sm:rounded-2xl sm:p-2", inMonth ? "bg-canvas" : "bg-transparent", !inMonth && "opacity-40")}
                  >
                    <span
                      className={cn(
                        "grid size-6 place-items-center rounded-full font-display text-xs font-bold tabular-nums sm:size-7",
                        isToday ? "bg-ink text-white" : weekend ? "text-red-600" : "text-ink",
                      )}
                    >
                      {day.getUTCDate()}
                    </span>
                    <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                      {dayEvents.slice(0, 3).map((e) => (
                        <span key={e.id} className={cn("size-1.5 rounded-full", EVENT_DOT[e.type])} aria-hidden />
                      ))}
                    </div>
                    <ul className="mt-1 hidden space-y-0.5 sm:block">
                      {dayEvents.slice(0, 2).map((e) => (
                        <li key={e.id} className={cn("rounded-md px-1.5 py-0.5 text-[10px] leading-tight font-semibold wrap-break-word", SOFT_TONES[EVENT_TYPE[e.type].tone])}>
                          {e.title}
                        </li>
                      ))}
                      {dayEvents.length > 2 && <li className="px-1.5 text-[10px] text-ink-muted">+{dayEvents.length - 2} lagi</li>}
                    </ul>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-muted" aria-hidden>
              {(Object.keys(EVENT_TYPE) as EventType[]).map((type) => (
                <span key={type} className="inline-flex items-center gap-1.5">
                  <span className={cn("size-2.5 rounded-full", EVENT_DOT[type])} />
                  {EVENT_TYPE[type].label}
                </span>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Agenda bulan ini" description={`${monthEvents.length} agenda`} />
            {monthEvents.length === 0 ? (
              <p className="text-sm text-ink-muted">Tidak ada agenda di bulan ini.</p>
            ) : (
              <ul className="space-y-2">
                {monthEvents.map((e) => (
                  <EventItem
                    key={`${e.id}:${e.startDate.getTime()}:${e.endDate.getTime()}:${e.title}`}
                    academicYearId={year.id}
                    readOnly={readOnly}
                    rangeLabel={formatDayRange(e.startDate, e.endDate)}
                    event={{ id: e.id, title: e.title, type: e.type, startDate: dayInput(e.startDate), endDate: dayInput(e.endDate), description: e.description ?? "" }}
                  />
                ))}
              </ul>
            )}
          </Card>
        </div>

        {!readOnly && (
          <Card className="min-w-0 xl:col-span-4 xl:self-start">
            <CardHeader title="Tambah agenda" description={`Tahun ajaran ${year.name}`} />
            <EventForm
              key={requested ?? fallback}
              academicYearId={year.id}
              defaults={{
                title: "",
                type: "KEGIATAN",
                startDate: dayInput(first < year.startDate ? year.startDate : first),
                endDate: dayInput(first < year.startDate ? year.startDate : first),
                description: "",
              }}
            />
          </Card>
        )}
      </div>
    </>
  );
}
