import { CalendarRange } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AnnounceSchedule, DeletePeriod, ExamSlotRow, PeriodForm } from "@/components/curriculum/exam-controls";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { Meter } from "@/components/ui/meter";
import { PageHeader } from "@/components/ui/page-header";
import { dayInput } from "@/lib/admin/periods";
import { ASSESSMENT_TYPE } from "@/lib/assessments";
import { requireRole } from "@/lib/auth/dal";
import { semesterLabel } from "@/lib/data/period";
import { addDays, formatDayRange, wibDate, wibDateTimeInput } from "@/lib/datetime";
import { PERIOD_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Jadwal ujian" };

const dayLabel = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const NOTICE: Record<string, string> = { baru: "Periode ujian dibuat. Sekarang isi jadwal tiap mapel.", ubah: "Periode ujian diperbarui.", hapus: "Periode ujian dihapus." };

export default async function ExamSchedulePage({ searchParams }: PageProps<"/kurikulum/jadwal/ujian">) {
  await requireRole("KURIKULUM");
  const params = await searchParams;
  const semesters = await prisma.semester.findMany({
    where: { status: { in: ["ACTIVE", "PLANNED"] } },
    orderBy: { startDate: "asc" },
    select: { id: true, type: true, status: true, academicYearId: true, startDate: true, endDate: true, academicYear: { select: { name: true } } },
  });
  const semester = semesters.find((s) => s.id === params.semester) ?? semesters.find((s) => s.status === "ACTIVE") ?? semesters[0];
  const viewTabs = (id?: string) => (
    <div className="mb-4">
      <FilterChips
        label="Jenis jadwal"
        surface="white"
        chips={[
          { key: "pelajaran", label: "Jadwal pelajaran", href: `/kurikulum/jadwal${id ? `?semester=${id}` : ""}`, active: false },
          { key: "ujian", label: "Jadwal ujian", href: `/kurikulum/jadwal/ujian${id ? `?semester=${id}` : ""}`, active: true },
        ]}
      />
    </div>
  );
  if (!semester) {
    return (
      <>
        <PageHeader title="Jadwal ujian" />
        {viewTabs()}
        <Card>
          <EmptyState title="Belum ada semester yang bisa diatur" description="Minta admin membuka tahun ajaran baru dulu." />
        </Card>
      </>
    );
  }

  const today = wibDate();
  const periods = await prisma.examPeriod.findMany({ where: { semesterId: semester.id }, orderBy: { startDate: "asc" }, select: { id: true, name: true, type: true, startDate: true, endDate: true } });
  const period = periods.find((p) => p.id === params.periode) ?? periods.find((p) => p.endDate >= today) ?? periods.at(-1);
  const [groups, courses] = await Promise.all([
    prisma.classGroup.findMany({ where: { academicYearId: semester.academicYearId }, orderBy: [{ gradeLevel: "asc" }, { name: "asc" }], select: { id: true, name: true, room: true } }),
    period
      ? prisma.course.findMany({
          where: { semesterId: semester.id, isArchived: false },
          orderBy: { subject: { name: "asc" } },
          select: {
            id: true,
            classGroupId: true,
            subject: { select: { name: true } },
            teacher: { select: { user: { select: { name: true } } } },
            examSlots: {
              where: { examPeriodId: period.id },
              select: { startsAt: true, endsAt: true, room: true, assessment: { select: { status: true, _count: { select: { attempts: true } } } } },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const selected = groups.find((g) => g.id === params.rombel) ?? groups[0];
  const scheduled = courses.filter((c) => c.examSlots.length).length;
  const prepared = courses.filter((c) => c.examSlots[0]?.assessment?.status === "PUBLISHED").length;
  const days: { value: string; label: string }[] = [];
  if (period) for (let d = period.startDate; d <= period.endDate; d = addDays(d, 1)) if (d.getUTCDay() !== 0) days.push({ value: dayInput(d), label: dayLabel.format(d) });
  const href = (changes: Record<string, string>) =>
    `/kurikulum/jadwal/ujian?${new URLSearchParams({ semester: semester.id, ...(period ? { periode: period.id } : {}), ...(selected ? { rombel: selected.id } : {}), ...changes })}`;
  const editing = params.ubah === "1" && period;
  const notice = typeof params.disimpan === "string" ? NOTICE[params.disimpan] : undefined;

  return (
    <>
      <PageHeader title="Jadwal ujian" description="Periode STS dan SAS beserta jadwal tiap mapel per rombel. Guru menyiapkan soal langsung dari jadwal ini." />
      {viewTabs(semester.id)}
      <nav aria-label="Pilih semester" className="mb-6 flex flex-wrap gap-2">
        {semesters.map((s) => {
          const active = s.id === semester.id;
          return (
            <Link
              key={s.id}
              href={`/kurikulum/jadwal/ujian?semester=${s.id}`}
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
      {notice && (
        <Alert kind="success" className="mb-6">
          {notice}
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-8">
          {!period ? (
            <Card>
              <EmptyState title="Belum ada periode ujian" description="Buat periode STS atau SAS dulu di samping." />
            </Card>
          ) : (
            <>
              {periods.length > 1 && (
                <FilterChips label="Pilih periode ujian" surface="white" chips={periods.map((p) => ({ key: p.id, label: p.name, href: href({ periode: p.id }), active: p.id === period.id }))} />
              )}
              <Card surface="bg-periwinkle-100">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-periwinkle-700">
                      <CalendarRange className="size-5" aria-hidden />
                    </span>
                    <div>
                      <p className="font-display text-xs font-bold text-periwinkle-700">{ASSESSMENT_TYPE[period.type].label}</p>
                      <h2 className="font-display text-lg font-extrabold">{period.name}</h2>
                      <p className="text-sm text-ink-soft">{formatDayRange(period.startDate, period.endDate)}</p>
                    </div>
                  </div>
                  <Link href={href({ ubah: "1" })} className="text-sm font-semibold text-primary-700 hover:text-primary-800">
                    Ubah periode
                  </Link>
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm">
                      <strong className="font-display">{scheduled}</strong> dari {courses.length} mapel sudah dijadwalkan
                    </p>
                    <Meter value={scheduled} max={courses.length || 1} label="Mapel terjadwal" tone="ink" size="sm" className="mt-2" />
                  </div>
                  <div>
                    <p className="text-sm">
                      <strong className="font-display">{prepared}</strong> dari {scheduled} soal sudah diterbitkan guru
                    </p>
                    <Meter value={prepared} max={scheduled || 1} label="Soal terbit" tone="lime" size="sm" className="mt-2" />
                  </div>
                </div>
              </Card>

              <nav aria-label="Pilih rombel" className="flex flex-wrap gap-2">
                {groups.map((group) => {
                  const list = courses.filter((c) => c.classGroupId === group.id);
                  const complete = list.length > 0 && list.every((c) => c.examSlots.length);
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
                      <span className={cn("size-2 rounded-full", complete ? "bg-secondary-500" : "bg-tertiary-500")} aria-hidden />
                      {group.name}
                      <span className="sr-only">{complete ? ", lengkap" : ", belum lengkap"}</span>
                    </Link>
                  );
                })}
              </nav>

              {selected && (
                <Card padding="none">
                  <div className="px-5 pt-5 sm:px-6 sm:pt-6">
                    <CardHeader title={`Jadwal ujian ${selected.name}`} description="Pilih tanggal dan jam, lalu simpan per mapel. Ruang kosong memakai ruang rombel." className="mb-2" />
                  </div>
                  <ul className="divide-y divide-line">
                    {courses
                      .filter((c) => c.classGroupId === selected.id)
                      .map((course) => {
                        const slot = course.examSlots[0];
                        const status: { tone: BadgeTone; label: string } = !slot
                          ? { tone: "slate", label: "Belum dijadwalkan" }
                          : !slot.assessment
                            ? { tone: "peach", label: "Soal belum disiapkan" }
                            : slot.assessment.status === "PUBLISHED"
                              ? { tone: "lime", label: "Soal terbit" }
                              : { tone: "amber", label: "Soal masih draf" };
                        const start = slot ? wibDateTimeInput(slot.startsAt) : "";
                        return (
                          <li key={course.id} className="px-5 py-4 sm:px-6">
                            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-display text-sm font-bold">{course.subject.name}</p>
                                <p className="text-xs text-ink-muted">{course.teacher.user.name}</p>
                              </div>
                              <Badge tone={status.tone}>{status.label}</Badge>
                            </div>
                            <ExamSlotRow
                              periodId={period.id}
                              courseId={course.id}
                              label={course.subject.name}
                              days={days}
                              scheduled={Boolean(slot)}
                              locked={Boolean(slot?.assessment?._count.attempts)}
                              defaults={{
                                date: start.slice(0, 10),
                                startTime: start ? start.slice(11, 16) : "07:30",
                                endTime: slot ? wibDateTimeInput(slot.endsAt).slice(11, 16) : "09:00",
                                room: slot?.room ?? "",
                              }}
                            />
                          </li>
                        );
                      })}
                  </ul>
                </Card>
              )}
            </>
          )}
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-4">
          <Card>
            <CardHeader title={editing ? "Ubah periode" : "Periode ujian baru"} description={semesterLabel(semester)} />
            <PeriodForm
              key={editing ? period.id : "baru"}
              semesterId={semester.id}
              defaults={
                editing
                  ? { id: period.id, name: period.name, type: period.type === "MIDTERM" ? "MIDTERM" : "FINAL", startDate: dayInput(period.startDate), endDate: dayInput(period.endDate) }
                  : { name: "", type: "FINAL", startDate: "", endDate: "" }
              }
            />
          </Card>
          {period && (
            <>
              <Card>
                <CardHeader title="Umumkan jadwal" description="Kirim setelah jadwal lengkap. Siswa dan guru bisa melihat jadwalnya di menu Jadwal kapan saja." />
                <AnnounceSchedule periodId={period.id} />
              </Card>
              <Card>
                <CardHeader title="Hapus periode" description="Hanya bisa selama belum ada guru yang menyiapkan soal dari jadwal ini." />
                <DeletePeriod periodId={period.id} />
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}
