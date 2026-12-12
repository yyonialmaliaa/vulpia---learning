import { AlertTriangle, CheckCircle2, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DeleteSlot, SlotForm } from "@/components/curriculum/schedule-controls";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/dal";
import { clock, findScheduleClashes, minutesBetween, SCHOOL_DAYS, toJp } from "@/lib/curriculum/schedule";
import { semesterLabel } from "@/lib/data/period";
import { DAY_NAMES } from "@/lib/datetime";
import { PERIOD_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Jadwal" };

export default async function SchedulePage({ searchParams }: PageProps<"/kurikulum/jadwal">) {
  await requireRole("KURIKULUM");
  const params = await searchParams;

  const semesters = await prisma.semester.findMany({
    where: { status: { in: ["ACTIVE", "PLANNED"] } },
    orderBy: { startDate: "asc" },
    select: { id: true, type: true, status: true, academicYearId: true, academicYear: { select: { name: true, curriculumId: true } } },
  });
  const semester = semesters.find((s) => s.id === params.semester) ?? semesters.find((s) => s.status === "ACTIVE") ?? semesters[0];
  if (!semester) {
    return (
      <>
        <PageHeader title="Jadwal" />
        <Card>
          <EmptyState title="Belum ada semester yang bisa diatur" description="Minta admin membuka tahun ajaran baru dulu." />
        </Card>
      </>
    );
  }

  const [groups, courses, items] = await Promise.all([
    prisma.classGroup.findMany({
      where: { academicYearId: semester.academicYearId },
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
      select: { id: true, name: true, room: true, gradeLevel: true, majorId: true },
    }),
    prisma.course.findMany({
      where: { semesterId: semester.id, isArchived: false },
      orderBy: { subject: { name: "asc" } },
      select: {
        id: true,
        classGroupId: true,
        teacherId: true,
        subjectId: true,
        subject: { select: { code: true, name: true } },
        teacher: { select: { user: { select: { name: true } } } },
        classGroup: { select: { name: true } },
        scheduleSlots: { orderBy: { startTime: "asc" }, select: { id: true, dayOfWeek: true, startTime: true, endTime: true, room: true } },
      },
    }),
    prisma.curriculumSubject.findMany({
      where: { curriculumId: semester.academicYear.curriculumId ?? "" },
      select: { subjectId: true, gradeLevel: true, majorId: true, weeklyHours: true },
    }),
  ]);

  const requiredHours = (group: { gradeLevel: number; majorId: string | null }, subjectId: string) =>
    items.find((i) => i.subjectId === subjectId && i.gradeLevel === group.gradeLevel && (i.majorId === null || i.majorId === group.majorId))?.weeklyHours ?? null;
  const scheduledHours = (course: (typeof courses)[number]) => toJp(course.scheduleSlots.reduce((sum, s) => sum + minutesBetween(s.startTime, s.endTime), 0));
  const coverage = groups.map((group) => {
    const list = courses.filter((c) => c.classGroupId === group.id);
    const short = list.filter((c) => scheduledHours(c) < (requiredHours(group, c.subjectId) ?? 0)).length;
    return { group, courses: list.length, short };
  });

  const selected = groups.find((g) => g.id === params.rombel) ?? groups[0];
  const selectedCourses = selected ? courses.filter((c) => c.classGroupId === selected.id) : [];
  const slots = selectedCourses.flatMap((course) => course.scheduleSlots.map((slot) => ({ ...slot, course })));

  const allSlots = courses.flatMap((c) => c.scheduleSlots.map((s) => ({ ...s, courseId: c.id, teacherId: c.teacherId, classGroupId: c.classGroupId })));
  const courseById = new Map(courses.map((c) => [c.id, c]));
  const clashes = findScheduleClashes(allSlots);
  const href = (changes: Record<string, string>) => `/kurikulum/jadwal?${new URLSearchParams({ semester: semester.id, ...(selected && { rombel: selected.id }), ...changes })}`;

  return (
    <>
      <PageHeader
        title="Jadwal"
        description="Jadwal pelajaran mingguan per rombel. Setiap jadwal baru dicek dulu supaya tidak bentrok guru, rombel, atau ruang."
      />
      <div className="mb-4">
        <FilterChips
          label="Jenis jadwal"
          surface="white"
          chips={[
            { key: "pelajaran", label: "Jadwal pelajaran", href: `/kurikulum/jadwal?semester=${semester.id}`, active: true },
            { key: "ujian", label: "Jadwal ujian", href: `/kurikulum/jadwal/ujian?semester=${semester.id}`, active: false },
          ]}
        />
      </div>

      <nav aria-label="Pilih semester" className="mb-4 flex flex-wrap gap-2">
        {semesters.map((s) => {
          const active = s.id === semester.id;
          return (
            <Link
              key={s.id}
              href={`/kurikulum/jadwal?semester=${s.id}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-3.5 py-2 text-sm font-medium transition",
                active ? "bg-ink text-white" : "bg-white text-ink-soft shadow-card hover:bg-primary-50 hover:text-primary-700",
              )}
            >
              {semesterLabel(s)}
              <span className={cn("rounded-md px-1.5 py-0.5 text-[11px]", active ? "bg-white/15" : "bg-canvas")}>{PERIOD_STATUS[s.status].label}</span>
            </Link>
          );
        })}
      </nav>

      {groups.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada rombel" description="Admin perlu membuat rombel untuk tahun ajaran ini dulu." />
        </Card>
      ) : (
        <>
          <nav aria-label="Pilih rombel" className="mb-6 flex flex-wrap gap-2">
            {coverage.map(({ group, courses: count, short }) => {
              const active = group.id === selected?.id;
              return (
                <Link
                  key={group.id}
                  href={href({ rombel: group.id })}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition",
                    active ? "bg-ink text-white" : "bg-white text-ink-soft shadow-card hover:bg-primary-50 hover:text-primary-700",
                  )}
                >
                  <span className={cn("size-2 rounded-full", count > 0 && short === 0 ? "bg-secondary-500" : "bg-tertiary-500")} aria-hidden />
                  {group.name}
                  {short > 0 && <span className="sr-only">, {short} mapel kurang jam</span>}
                </Link>
              );
            })}
          </nav>

          <div className="grid gap-6 xl:grid-cols-12">
            <Card className="min-w-0 xl:col-span-8 xl:self-start">
              <CardHeader title={`Jadwal ${selected.name}`} description={`${slots.length} pertemuan per pekan${selected.room ? ` · ruang utama ${selected.room}` : ""}`} />
              <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                {SCHOOL_DAYS.map((day) => {
                  const daySlots = slots.filter((s) => s.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
                  return (
                    <section key={day} aria-label={DAY_NAMES[day]} className="rounded-xl bg-canvas p-3.5">
                      <h3 className="mb-2.5 px-1 font-display text-sm font-extrabold">{DAY_NAMES[day]}</h3>
                      {daySlots.length === 0 ? (
                        <p className="px-1 pb-1 text-xs text-ink-muted">Belum ada pelajaran.</p>
                      ) : (
                        <ol className="space-y-2">
                          {daySlots.map((slot) => {
                            const tone = CARD_TONES[subjectStyle(slot.course.subject.code).tone];
                            const label = `${slot.course.subject.name}, ${DAY_NAMES[day]} ${clock(slot.startTime)}`;
                            return (
                              <li key={slot.id} className="relative flex items-start gap-2 overflow-hidden rounded-2xl bg-white p-3 pl-4">
                                <span className={cn("absolute inset-y-0 left-0 w-1", tone.accent)} aria-hidden />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-xs font-semibold text-ink-soft tabular-nums">
                                    {clock(slot.startTime)} - {clock(slot.endTime)}
                                  </span>
                                  <span className="block font-display text-sm leading-snug font-bold">{slot.course.subject.name}</span>
                                  <span className="block wrap-break-word text-xs text-ink-muted">{slot.course.teacher.user.name}</span>
                                  {slot.room && (
                                    <span className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
                                      <MapPin className="size-3.5" aria-hidden />
                                      {slot.room}
                                    </span>
                                  )}
                                </span>
                                <DeleteSlot slotId={slot.id} label={label} />
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </section>
                  );
                })}
              </div>
            </Card>

            <div className="min-w-0 space-y-6 xl:col-span-4">
              <Card>
                <CardHeader title="Tambah jadwal" description={`Untuk ${selected.name}`} />
                {selectedCourses.length === 0 ? (
                  <p className="text-sm text-ink-muted">Rombel ini belum punya penugasan guru. Isi dulu di menu Kelas & Guru.</p>
                ) : (
                  <SlotForm
                    key={selected.id}
                    courses={selectedCourses.map((c) => ({ id: c.id, label: `${c.subject.name} · ${c.teacher.user.name.split(",")[0]}` }))}
                    roomHint={selected.room ?? ""}
                  />
                )}
              </Card>

              <Card>
                <CardHeader title="Kecukupan jam" description="Jam terjadwal dibanding JP di struktur kurikulum." />
                <ul className="space-y-2">
                  {selectedCourses.map((course) => {
                    const need = requiredHours(selected, course.subjectId);
                    const have = scheduledHours(course);
                    const tone = need === null ? "slate" : have < need ? "peach" : have > need ? "periwinkle" : "lime";
                    return (
                      <li key={course.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="min-w-0 wrap-break-word">{course.subject.name}</span>
                        <Badge tone={tone} className="shrink-0 tabular-nums">
                          {have}
                          {need !== null && ` / ${need}`} JP
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              </Card>

              <Card>
                <CardHeader title="Bentrok di semester ini" />
                {clashes.length === 0 ? (
                  <div className="flex items-center gap-3 rounded-xl bg-secondary-50 p-3.5 text-sm text-secondary-900">
                    <CheckCircle2 className="size-5 shrink-0 text-secondary-600" aria-hidden />
                    <span>Tidak ada bentrok guru, rombel, atau ruang.</span>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {clashes.slice(0, 6).map((clash, i) => {
                      const first = courseById.get(clash.a.courseId);
                      const second = courseById.get(clash.b.courseId);
                      return (
                        <li key={i} className="flex items-start gap-3 rounded-xl bg-red-50 p-3 text-sm">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-600" aria-hidden />
                          <span>
                            Bentrok {clash.kind} {DAY_NAMES[clash.a.dayOfWeek]} {clock(clash.a.startTime)}: {first?.subject.name} ({first?.classGroup.name}) dan{" "}
                            {second?.subject.name} ({second?.classGroup.name})
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </>
  );
}
