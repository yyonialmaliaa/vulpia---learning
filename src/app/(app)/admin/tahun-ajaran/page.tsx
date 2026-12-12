import { CalendarPlus, CircleCheck, CircleDashed } from "lucide-react";
import type { Metadata } from "next";
import { ActivateSemester, SemesterDates } from "@/components/admin/period-controls";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Meter } from "@/components/ui/meter";
import { PageHeader } from "@/components/ui/page-header";
import { dayInput } from "@/lib/admin/periods";
import { requireRole } from "@/lib/auth/dal";
import { semesterLabel } from "@/lib/data/period";
import { daysBetween, formatDayRange, wibDate } from "@/lib/datetime";
import { PERIOD_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { cn, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Tahun Ajaran" };

const ACCENT = { ACTIVE: "bg-secondary-400", PLANNED: "bg-periwinkle-400", ARCHIVED: "bg-slate-300" };

export default async function AcademicYearsPage({ searchParams }: PageProps<"/admin/tahun-ajaran">) {
  await requireRole("ADMIN");
  const { dibuka } = await searchParams;
  const today = wibDate();

  const years = await prisma.academicYear.findMany({
    orderBy: { startDate: "desc" },
    select: {
      id: true,
      name: true,
      status: true,
      startDate: true,
      endDate: true,
      curriculum: { select: { name: true } },
      _count: { select: { classGroups: true, enrollments: true } },
      semesters: {
        orderBy: { startDate: "asc" },
        select: { id: true, type: true, status: true, startDate: true, endDate: true, _count: { select: { courses: true } } },
      },
    },
  });

  const semesters = years.flatMap((year) => year.semesters.map((semester) => ({ ...semester, year })));
  const active = semesters.find((s) => s.status === "ACTIVE");
  const next = semesters
    .filter((s) => s.status === "PLANNED")
    .filter((s) => s.type === "GANJIL" || s.year.semesters.find((x) => x.type === "GANJIL")?.status !== "PLANNED")
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())[0];

  const nextSlots = next ? await prisma.scheduleSlot.count({ where: { course: { semesterId: next.id } } }) : 0;
  const nextLabel = next ? semesterLabel({ type: next.type, academicYear: next.year }) : "";
  const warnings: string[] = [];
  if (next) {
    if (next.year._count.classGroups === 0) warnings.push("Tahun ajaran ini belum punya rombel. Buat rombel dan tempatkan siswa dulu.");
    if (next._count.courses === 0) warnings.push("Belum ada penugasan guru untuk semester ini, jadi kelas siswa dan guru masih kosong.");
    const skipped = active && active.year.id !== next.year.id ? active.year.semesters.filter((s) => s.status === "PLANNED") : [];
    for (const s of skipped) warnings.push(`${semesterLabel({ type: s.type, academicYear: active!.year })} belum pernah berjalan dan akan ikut diarsipkan.`);
  }
  const checklist = next
    ? [
        { label: "Rombel", done: next.year._count.classGroups > 0, value: `${next.year._count.classGroups} rombel, ${next.year._count.enrollments} siswa` },
        { label: "Penugasan guru", done: next._count.courses > 0, value: `${next._count.courses} kelas` },
        { label: "Jadwal pelajaran", done: nextSlots > 0, value: `${nextSlots} slot per pekan` },
      ]
    : [];

  const activeTotal = active ? daysBetween(active.startDate, active.endDate) + 1 : 0;
  const activeElapsed = active ? Math.min(activeTotal, Math.max(0, daysBetween(active.startDate, today) + 1)) : 0;

  return (
    <>
      <PageHeader
        title="Tahun Ajaran"
        description="Buka tahun ajaran baru, atur tanggal semester, dan pindah ke semester berikutnya. Hanya satu semester yang aktif dalam satu waktu."
        actions={
          <ButtonLink href="/admin/tahun-ajaran/baru">
            <CalendarPlus aria-hidden />
            Buka tahun ajaran
          </ButtonLink>
        }
      />

      {typeof dibuka === "string" && (
        <Alert kind="success" className="mb-6">
          Tahun ajaran {dibuka} sudah dibuka dengan status direncanakan. Siapkan rombel, lalu minta Waka Kurikulum mengisi penugasan dan jadwal
          sebelum semesternya diaktifkan.
        </Alert>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-12 xl:gap-6">
        <Card className="relative overflow-hidden xl:col-span-7">
          <span className="absolute inset-x-6 top-0 h-1 rounded-b-full bg-secondary-400" aria-hidden />
          <p className="font-display text-[11px] font-bold text-ink-muted">Semester aktif</p>
          {active ? (
            <>
              <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight">
                {semesterLabel({ type: active.type, academicYear: active.year })}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">{formatDayRange(active.startDate, active.endDate)}</p>
              <Meter value={activeElapsed} max={activeTotal} tone="lime" label="Hari semester yang sudah berjalan" className="mt-5" />
              <p className="mt-2 text-xs text-ink-muted">
                Hari ke-{activeElapsed} dari {activeTotal} hari
              </p>
              <dl className="mt-5 grid grid-cols-3 gap-3">
                {[
                  ["Rombel", active.year._count.classGroups],
                  ["Siswa", active.year._count.enrollments],
                  ["Kelas", active._count.courses],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-canvas px-4 py-3">
                    <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
                    <dd className="mt-0.5 font-display text-xl font-extrabold">{formatNumber(Number(value))}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-soft">Belum ada semester aktif. Aktifkan semester supaya dashboard semua pengguna terisi.</p>
          )}
        </Card>

        <section className="rounded-2xl bg-periwinkle-100 p-5 sm:p-6 xl:col-span-5" aria-labelledby="semester-berikutnya">
          <p className="font-display text-[11px] font-bold text-periwinkle-700">Semester berikutnya</p>
          {next ? (
            <>
              <h2 id="semester-berikutnya" className="mt-2 font-display text-xl font-extrabold tracking-tight">
                {nextLabel}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">{formatDayRange(next.startDate, next.endDate)}</p>
              <ul className="mt-4 space-y-2">
                {checklist.map((item) => (
                  <li key={item.label} className="flex items-center gap-3 rounded-2xl bg-white/70 px-3.5 py-2.5 text-sm">
                    {item.done ? (
                      <CircleCheck className="size-5 shrink-0 text-secondary-600" aria-label="Sudah siap" />
                    ) : (
                      <CircleDashed className="size-5 shrink-0 text-tertiary-700" aria-label="Belum siap" />
                    )}
                    <span className="min-w-0 flex-1 font-semibold">{item.label}</span>
                    <span className="text-xs text-ink-soft">{item.value}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4">
                <ActivateSemester key={next.id} semesterId={next.id} label={nextLabel} warnings={warnings} />
              </div>
            </>
          ) : (
            <>
              <h2 id="semester-berikutnya" className="mt-2 font-display text-xl font-extrabold tracking-tight">
                Belum direncanakan
              </h2>
              <p className="mt-1 text-sm text-ink-soft">Buka tahun ajaran baru untuk menyiapkan semester berikutnya.</p>
            </>
          )}
        </section>
      </div>

      <h2 className="mb-3 font-display text-lg font-extrabold tracking-tight">Semua tahun ajaran</h2>
      {years.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada tahun ajaran" description="Buka tahun ajaran pertama untuk mulai memakai Vulpia." />
        </Card>
      ) : (
        <div className="space-y-4">
          {years.map((year) => (
            <Card key={year.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-xl font-extrabold">{year.name}</h3>
                    <Badge tone={PERIOD_STATUS[year.status].tone}>{PERIOD_STATUS[year.status].label}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">
                    {formatDayRange(year.startDate, year.endDate)}
                    {year.curriculum && ` · ${year.curriculum.name}`}
                  </p>
                </div>
                <p className="text-sm text-ink-soft">
                  {year._count.classGroups} rombel · {formatNumber(year._count.enrollments)} siswa
                </p>
              </div>
              <ul className="mt-4 grid gap-3 md:grid-cols-2">
                {year.semesters.map((semester) => {
                  const label = semesterLabel({ type: semester.type, academicYear: year });
                  return (
                    <li key={semester.id} className="relative overflow-hidden rounded-2xl bg-canvas p-4 pl-5">
                      <span className={cn("absolute inset-y-0 left-0 w-1.5", ACCENT[semester.status])} aria-hidden />
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-display font-bold">Semester {semester.type === "GANJIL" ? "Ganjil" : "Genap"}</p>
                          <p className="text-xs text-ink-muted">{formatDayRange(semester.startDate, semester.endDate)}</p>
                        </div>
                        <Badge tone={PERIOD_STATUS[semester.status].tone}>{PERIOD_STATUS[semester.status].label}</Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-ink-soft">{semester._count.courses} kelas</p>
                        {semester.status !== "ARCHIVED" && (
                          <SemesterDates semesterId={semester.id} label={label} startDate={dayInput(semester.startDate)} endDate={dayInput(semester.endDate)} />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
