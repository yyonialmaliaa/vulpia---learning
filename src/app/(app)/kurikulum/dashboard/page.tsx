import { Activity, AlertTriangle, BookMarked, CalendarClock, CalendarDays, CheckCircle2, Clock3, FileCheck2, Flame, Target, UserRound } from "lucide-react";
import type { Metadata } from "next";
import { DashboardColumns, HeroRow } from "@/components/dashboard/dashboard-layout";
import { GreetingRow } from "@/components/dashboard/greeting-row";
import { SetupChecklist } from "@/components/dashboard/setup-checklist";
import { PlanCard, PlanGrid } from "@/components/dashboard/plan-card";
import { SpotlightCard } from "@/components/dashboard/spotlight-card";
import { TipCard } from "@/components/dashboard/tip-card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Meter } from "@/components/ui/meter";
import { SectionTitle } from "@/components/ui/section-title";
import { StatTile } from "@/components/ui/stat-tile";
import { requireRole } from "@/lib/auth/dal";
import { ACTIVITY_ALERT } from "@/lib/data/activity";
import { getCurriculumDashboard } from "@/lib/data/curriculum-dashboard";
import { getCurriculumSetup } from "@/lib/data/setup";
import { DAY_NAMES, daysBetween, formatDayRange, greeting, timeAgo, wibDate } from "@/lib/datetime";
import { EVENT_TYPE } from "@/lib/labels";
import { ROLE_TIPS } from "@/lib/navigation";
import { cn, firstName, formatDecimal, formatPercent, percent } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard Kurikulum" };

function PercentCell({ value, label, warnBelow }: { value: number | null; label: string; warnBelow: number }) {
  if (value === null) return <span className="text-ink-muted">-</span>;
  const low = value < warnBelow;
  return (
    <div className="min-w-24">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className={cn("font-semibold tabular-nums", low && "text-tertiary-800")}>{formatPercent(Math.round(value))}</span>
        {low && <AlertTriangle className="size-3.5 text-tertiary-700" aria-label="Perlu perhatian" />}
      </div>
      <Meter value={value} label={label} size="sm" tone={low ? "peach" : "lime"} className="mt-1" />
    </div>
  );
}

function examChip(days: number) {
  if (days > 1) return `${days} hari lagi`;
  if (days === 1) return "Besok";
  return days === 0 ? "Hari ini" : "Berlangsung";
}

export default async function CurriculumDashboardPage() {
  const user = await requireRole("KURIKULUM");
  const [data, setup] = await Promise.all([getCurriculumDashboard(), getCurriculumSetup()]);
  const checklist = (
    <SetupChecklist title="Persiapan kurikulum" description="Setelah admin menyiapkan rombel dan akun, lengkapi langkah berikut." steps={setup} />
  );
  const now = new Date();
  const hello = `Halo, ${firstName(user.name)}!`;

  if (data.status !== "ok") {
    return (
      <div className="space-y-6">
        <GreetingRow name={user.name} title={hello} subtitle="Selamat datang di Vulpia Learning." />
        {checklist}
        <Card>
          <EmptyState title="Belum ada semester aktif" description="Minta admin mengaktifkan semester agar data kurikulum bisa disusun." />
        </Card>
      </div>
    );
  }

  const exam = data.examPeriod;
  const firstModule = data.modulesToReview[0];

  return (
    <div className="space-y-6">
      <GreetingRow name={user.name} title={hello} subtitle="Mari pantau jalannya pembelajaran semester ini." />
      {checklist}

      <HeroRow
        spotlight={
          <SpotlightCard
            chip={greeting(now)}
            pose={data.attention.length > 0 ? "teach" : "cheer"}
            title={data.attention.length > 0 ? "Ada kelas yang perlu ditindaklanjuti" : "Semua kelas berjalan lancar"}
            description={
              data.attention.length > 0
                ? `${data.modulesToReviewCount} modul ajar menunggu review dan ${data.attention.length} kelas perlu perhatian.`
                : "Materi dan modul ajar sudah lengkap, siswa juga aktif mengerjakan tugas di semua kelas."
            }
          >
            <ButtonLink href="/kurikulum/monitoring" variant="inverted">
              <Activity aria-hidden />
              Monitoring
            </ButtonLink>
            <ButtonLink href="/kurikulum/jadwal" variant="white">
              Atur jadwal
            </ButtonLink>
          </SpotlightCard>
        }
        stats={
          <>
            <StatTile
              label="Mapel berjalan"
              value={data.subjectCount}
              icon={BookMarked}
              tone="violet"
              hint={`${data.courseCount} kelas di ${data.classCount} rombel`}
            />
            <StatTile
              label="Modul ajar"
              value={data.modulesIn}
              suffix={`/ ${data.courseCount}`}
              icon={FileCheck2}
              tone="peach"
              hint={`${data.modulesToReviewCount} menunggu review`}
            >
              <Meter value={data.modulesIn} max={data.courseCount} label="Modul ajar terkumpul" tone="peach" />
            </StatTile>
            <StatTile
              label="Keaktifan siswa"
              value={data.activity !== null ? formatPercent(Math.round(data.activity)) : "-"}
              icon={Flame}
              tone="lime"
              hint="Tugas dan kuis dikerjakan tepat waktu"
            />
            <StatTile
              label="Ketuntasan"
              value={data.mastery !== null ? formatPercent(Math.round(data.mastery)) : "-"}
              icon={Target}
              tone="periwinkle"
              hint={data.average !== null ? `Rata-rata nilai ${formatDecimal(Math.round(data.average * 10) / 10)}` : "Belum ada nilai"}
            />
          </>
        }
      />

      <DashboardColumns
        main={
          <>
            <section aria-labelledby="tindak-lanjut">
              <SectionTitle id="tindak-lanjut" title="Perlu ditindaklanjuti" description="Ujian terdekat dan modul ajar dari guru" />
              <PlanGrid count={2}>
                {exam ? (
                  <PlanCard
                    href="/kurikulum/jadwal/ujian"
                    tone="peach"
                    icon={CalendarClock}
                    iconLabel="Ujian"
                    chip={examChip(daysBetween(wibDate(now), exam.startDate))}
                    title={exam.name}
                    meta={[
                      { icon: CalendarDays, text: formatDayRange(exam.startDate, exam.endDate) },
                      { icon: FileCheck2, text: `${exam.prepared}/${exam.slots} soal sudah terbit` },
                    ]}
                    footer="Jadwal ujian"
                  >
                    <Meter value={exam.prepared} max={exam.slots || 1} label="Soal ujian terbit" tone="ink" size="sm" className="mt-3" />
                  </PlanCard>
                ) : (
                  <PlanCard
                    href="/kurikulum/jadwal/ujian"
                    tone="peach"
                    icon={CalendarClock}
                    iconLabel="Ujian"
                    chip="Ujian"
                    title="Belum ada jadwal ujian"
                    meta={[{ icon: CalendarDays, text: "Periode ujian berikutnya belum diatur" }]}
                    footer="Atur jadwal ujian"
                  />
                )}
                {firstModule ? (
                  <PlanCard
                    href="/kurikulum/monitoring"
                    tone="periwinkle"
                    icon={FileCheck2}
                    iconLabel="Modul ajar"
                    chip={`${data.modulesToReviewCount} modul`}
                    title={firstModule.title}
                    meta={[
                      { icon: UserRound, text: firstModule.teacher.user.name },
                      { icon: Clock3, text: `Dikirim ${timeAgo(firstModule.createdAt, now, true)}` },
                    ]}
                    footer={data.modulesToReviewCount > 1 ? `+${data.modulesToReviewCount - 1} modul lain menunggu` : "Mulai review"}
                  />
                ) : (
                  <PlanCard
                    href="/kurikulum/monitoring"
                    tone="periwinkle"
                    icon={FileCheck2}
                    iconLabel="Modul ajar"
                    chip="Beres"
                    title="Tidak ada modul yang menunggu review"
                    meta={[]}
                    footer="Buka monitoring"
                  />
                )}
              </PlanGrid>
            </section>

            <Card>
              <SectionTitle title="Progres per rombel" description="Materi lengkap artinya setiap bab sudah punya materi yang terbit." />
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] text-ink-muted">
                      <th scope="col" className="pr-4 pb-3 font-bold">
                        Rombel
                      </th>
                      <th scope="col" className="pr-4 pb-3 font-bold">
                        Materi lengkap
                      </th>
                      <th scope="col" className="pr-4 pb-3 font-bold">
                        Modul ajar
                      </th>
                      <th scope="col" className="pr-4 pb-3 font-bold">
                        Keaktifan
                      </th>
                      <th scope="col" className="pb-3 text-right font-bold">
                        Rata-rata
                      </th>
                      <th scope="col" className="pb-3 pl-4 font-bold">
                        Ketuntasan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.perClass.map((row) => (
                      <tr key={row.id}>
                        <th scope="row" className="py-3 pr-4 text-left font-display font-bold whitespace-nowrap">
                          {row.name}
                          <span className="block text-xs font-normal text-ink-muted">{row.courses} mapel</span>
                        </th>
                        <td className="py-3 pr-4">
                          <PercentCell value={percent(row.materialsComplete, row.courses)} label={`Materi lengkap ${row.name}`} warnBelow={100} />
                        </td>
                        <td className="py-3 pr-4 tabular-nums">
                          <span className="font-semibold">{row.modulesIn}</span>
                          <span className="text-ink-muted"> / {row.courses}</span>
                        </td>
                        <td className="py-3 pr-4">
                          <PercentCell value={row.activity} label={`Keaktifan ${row.name}`} warnBelow={ACTIVITY_ALERT} />
                        </td>
                        <td className="py-3 text-right font-semibold tabular-nums">
                          {row.average !== null ? formatDecimal(Math.round(row.average * 10) / 10) : "-"}
                        </td>
                        <td className="py-3 pl-4">
                          <PercentCell value={row.mastery} label={`Ketuntasan ${row.name}`} warnBelow={75} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="space-y-3 md:hidden">
                {data.perClass.map((row) => (
                  <li key={row.id} className="rounded-xl bg-canvas p-4">
                    <div className="flex items-baseline justify-between">
                      <p className="font-display font-bold">{row.name}</p>
                      <p className="text-xs text-ink-muted">
                        Modul {row.modulesIn}/{row.courses} · rata-rata {row.average !== null ? formatDecimal(Math.round(row.average)) : "-"}
                      </p>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-3 text-xs text-ink-muted">
                      <div>
                        Materi
                        <PercentCell value={percent(row.materialsComplete, row.courses)} label={`Materi lengkap ${row.name}`} warnBelow={100} />
                      </div>
                      <div>
                        Aktif
                        <PercentCell value={row.activity} label={`Keaktifan ${row.name}`} warnBelow={ACTIVITY_ALERT} />
                      </div>
                      <div>
                        Tuntas
                        <PercentCell value={row.mastery} label={`Ketuntasan ${row.name}`} warnBelow={75} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-ink-muted">
                <AlertTriangle className="size-3.5 shrink-0 text-tertiary-700" aria-hidden />
                Tanda ini muncul kalau materi belum lengkap, keaktifan siswa di bawah {ACTIVITY_ALERT}%, atau ketuntasan di bawah 75%.
              </p>
            </Card>
          </>
        }
        side={
          <>
            <Card>
              <SectionTitle title="Jadwal pelajaran" description={`${data.slotCount} slot per pekan`} href="/kurikulum/jadwal" linkLabel="Atur" />
              {data.clashes.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl bg-secondary-50 p-3.5 text-sm text-secondary-900">
                  <CheckCircle2 className="size-5 shrink-0 text-secondary-600" aria-hidden />
                  <span>Tidak ada bentrok guru, rombel, atau ruang.</span>
                </div>
              ) : (
                <ul className="space-y-2">
                  {data.clashes.slice(0, 4).map((clash, i) => (
                    <li key={i} className="flex items-start gap-3 rounded-xl bg-red-50 p-3 text-sm">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-600" aria-hidden />
                      <span>
                        Bentrok {clash.kind} {DAY_NAMES[clash.day]} {clash.time.replace(":", ".")}: {clash.first?.subject} ({clash.first?.className}) dan{" "}
                        {clash.second?.subject} ({clash.second?.className})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <SectionTitle
                title="Kelas perlu perhatian"
                description="Tindak lanjuti lewat catatan evaluasi untuk guru."
                href="/kurikulum/monitoring"
                linkLabel="Monitoring"
              />
              {data.attention.length === 0 ? (
                <EmptyState pose="cheer" title="Semua kelas aman" description="Materi dan modul ajar lengkap, siswanya juga aktif." />
              ) : (
                <ul className="space-y-2">
                  {data.attention.slice(0, 5).map((row) => (
                    <li key={row.id} className="rounded-xl bg-canvas px-3.5 py-3">
                      <p className="wrap-break-word text-sm font-semibold">
                        {row.subject} · {row.className}
                      </p>
                      <p className="text-xs text-ink-muted">{row.teacher}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {row.reasons.map((reason) => (
                          <Badge key={reason} tone="peach">
                            {reason}
                          </Badge>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <SectionTitle title="Agenda akademik" aside={<CalendarClock className="size-6 shrink-0 text-primary-500" aria-hidden />} />
              <ul className="space-y-3">
                {data.events.map((event) => (
                  <li key={event.id} className="flex items-start gap-3">
                    <Badge tone={EVENT_TYPE[event.type].tone} className="mt-0.5 w-20 justify-center">
                      {EVENT_TYPE[event.type].label}
                    </Badge>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{event.title}</p>
                      <p className="text-xs text-ink-muted">{formatDayRange(event.startDate, event.endDate)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        }
      />

      <TipCard text={ROLE_TIPS.KURIKULUM} className="lg:hidden" />
    </div>
  );
}
