import { ArrowRight, ClipboardCheck, FileBarChart, FileText, Flame, GraduationCap, Hourglass, School, UserRound, UserRoundCheck } from "lucide-react";
import type { Metadata } from "next";
import { BarList } from "@/components/charts/bar-list";
import { ChartCard, DataTable } from "@/components/charts/chart-card";
import { LineChart } from "@/components/charts/line-chart";
import { AnnouncementList } from "@/components/dashboard/announcement-list";
import { DashboardColumns, HeroRow } from "@/components/dashboard/dashboard-layout";
import { GreetingRow } from "@/components/dashboard/greeting-row";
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
import { getPrincipalDashboard } from "@/lib/data/principal-dashboard";
import { formatShortDay, greeting, timeAgo } from "@/lib/datetime";
import { REPORT_TYPE } from "@/lib/labels";
import { ROLE_TIPS } from "@/lib/navigation";
import { firstName, formatDecimal, formatNumber, formatPercent, percent } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard Kepala Sekolah" };

const round1 = (value: number) => Math.round(value * 10) / 10;
const GRADED_ALERT = 80;

export default async function PrincipalDashboardPage() {
  const user = await requireRole("KEPALA_SEKOLAH");
  const data = await getPrincipalDashboard();
  const now = new Date();
  const hello = `Halo, ${firstName(user.name)}!`;

  if (data.status !== "ok") {
    return (
      <div className="space-y-6">
        <GreetingRow name={user.name} title={hello} subtitle="Selamat datang di Vulpia Learning." />
        <Card>
          <EmptyState title="Belum ada semester aktif" description="Data akademik akan tampil setelah semester diaktifkan." />
        </Card>
      </div>
    );
  }

  const delta = data.activityDelta;
  const trend = data.trend.filter((week) => week.rate !== null);
  const trendPoints = trend.map((week) => ({
    label: formatShortDay(week.week),
    value: round1(week.rate!),
    detail: `Pekan ${formatShortDay(week.week)} · ${week.onTime} dari ${week.due} tepat waktu`,
  }));
  const classBars = data.perClass
    .filter((row) => row.average !== null)
    .map((row) => ({
      label: row.name,
      value: row.average!,
      display: formatDecimal(round1(row.average!)),
      detail: row.mastery !== null ? `Ketuntasan ${formatPercent(Math.round(row.mastery))}` : undefined,
    }));

  const activityAlerts = data.attention.filter((s) => s.activity !== null).length;
  const masteryAlerts = data.attention.filter((s) => s.belowPassing >= 3).length;
  const report = data.reports[0];
  const lowTeachers = data.teacherActivity.filter((t) => t.submitted > 0 && percent(t.graded, t.submitted) < GRADED_ALERT);

  return (
    <div className="space-y-6">
      <GreetingRow name={user.name} title={hello} subtitle="Berikut kondisi akademik sekolah hari ini." />

      <HeroRow
        spotlight={
          <SpotlightCard
            chip={greeting(now)}
            pose={data.reports.length > 0 ? "teach" : "cheer"}
            title={data.reports.length > 0 ? "Ada laporan yang menunggu persetujuan" : "Tidak ada laporan baru"}
            description={
              data.reports.length > 0
                ? `${data.reports.length} laporan akademik dari Waka Kurikulum siap ditinjau Bapak/Ibu.`
                : "Semua laporan sudah ditinjau. Tren keaktifan dan nilai bisa dipantau di bawah."
            }
          >
            <ButtonLink href="/kepala-sekolah/laporan" variant="inverted">
              Tinjau laporan
              <ArrowRight aria-hidden />
            </ButtonLink>
            <ButtonLink href="/kepala-sekolah/monitoring" variant="white">
              Monitoring
            </ButtonLink>
          </SpotlightCard>
        }
        stats={
          <>
            <StatTile label="Siswa aktif" value={formatNumber(data.studentCount)} icon={GraduationCap} tone="violet" hint={`Di ${data.classGroupCount} rombel`} />
            <StatTile label="Guru aktif" value={formatNumber(data.teacherCount)} icon={UserRoundCheck} tone="lime" hint={`Mengampu ${data.courseCount} kelas`} />
            <StatTile
              label="Keaktifan siswa"
              value={data.activityRate !== null ? formatPercent(round1(data.activityRate)) : "-"}
              icon={Flame}
              tone="periwinkle"
              hint={
                delta !== null
                  ? `${delta >= 0 ? "Naik" : "Turun"} ${formatDecimal(Math.abs(round1(delta)))} poin dari pekan sebelumnya`
                  : "Semester ini"
              }
            />
            <StatTile label="Kelas aktif" value={formatNumber(data.classGroupCount)} icon={School} tone="peach" hint={`Rombel ${data.semester.academicYear.name}`} />
          </>
        }
      />

      <DashboardColumns
        main={
          <>
            <section aria-labelledby="perlu-ditinjau">
              <SectionTitle id="perlu-ditinjau" title="Perlu ditinjau" description="Laporan akademik dan keaktifan guru" />
              <PlanGrid count={2}>
                {report ? (
                  <PlanCard
                    href="/kepala-sekolah/laporan"
                    tone="peach"
                    icon={FileBarChart}
                    iconLabel="Laporan"
                    chip={report.submittedAt ? timeAgo(report.submittedAt, now) : "Baru"}
                    title={report.title}
                    meta={[
                      { icon: FileText, text: REPORT_TYPE[report.type] },
                      { icon: UserRound, text: `Dari ${report.createdBy.name}` },
                    ]}
                    footer={data.reports.length > 1 ? `+${data.reports.length - 1} laporan lain menunggu` : "Tinjau laporan"}
                  />
                ) : (
                  <PlanCard
                    href="/kepala-sekolah/laporan"
                    tone="peach"
                    icon={FileBarChart}
                    iconLabel="Laporan"
                    chip="Beres"
                    title="Tidak ada laporan baru"
                    meta={[]}
                    footer="Lihat arsip laporan"
                  />
                )}
                <PlanCard
                  href="/kepala-sekolah/evaluasi-guru"
                  tone="periwinkle"
                  icon={ClipboardCheck}
                  iconLabel="Evaluasi guru"
                  chip={lowTeachers.length ? `${lowTeachers.length} guru` : "Aman"}
                  title={lowTeachers.length ? "Penilaian guru tertunda" : "Penilaian guru lancar"}
                  meta={
                    lowTeachers.length
                      ? [
                          { icon: Hourglass, text: `Pekerjaan siswa yang dinilai di bawah ${GRADED_ALERT}%` },
                          { icon: UserRound, text: `Paling banyak antre: ${lowTeachers[0].name}` },
                        ]
                      : [{ icon: Hourglass, text: `Pekerjaan siswa dinilai paling lambat ${data.gradingGraceDays} hari setelah tenggat` }]
                  }
                  footer="Evaluasi guru"
                />
              </PlanGrid>
            </section>

            <ChartCard
              className="min-w-0"
              title="Tren keaktifan per pekan"
              description="Tugas dan kuis yang dikerjakan tepat waktu, dikelompokkan per pekan tenggat."
              chart={
                trendPoints.length > 1 ? (
                  <LineChart points={trendPoints} suffix="%" ariaLabel="Tren keaktifan per pekan" />
                ) : (
                  <EmptyState title="Data belum cukup" description="Tren muncul setelah ada tenggat tugas atau kuis minimal dua pekan." />
                )
              }
              table={
                <DataTable
                  columns={["Pekan mulai", "Keaktifan", "Tepat waktu"]}
                  rows={trend.map((week) => [formatShortDay(week.week), `${formatDecimal(round1(week.rate!))}%`, `${week.onTime} dari ${week.due}`])}
                />
              }
            />
          </>
        }
        side={
          <>
            <ChartCard
              className="min-w-0"
              title="Rata-rata nilai per rombel"
              description="Dari tugas dan kuis yang sudah dinilai."
              chart={
                classBars.length ? (
                  <BarList bars={classBars} reference={{ value: 75, label: "KKTP 75" }} ariaLabel="Rata-rata nilai per rombel" />
                ) : (
                  <EmptyState title="Belum ada nilai" />
                )
              }
              table={
                <DataTable
                  columns={["Rombel", "Rata-rata", "Ketuntasan"]}
                  rows={data.perClass.map((row) => [
                    row.name,
                    row.average !== null ? formatDecimal(round1(row.average)) : "-",
                    row.mastery !== null ? formatPercent(Math.round(row.mastery)) : "-",
                  ])}
                />
              }
              footer={<p className="mt-4 text-xs text-ink-muted">Ketuk atau arahkan kursor ke bar untuk melihat persentase ketuntasan.</p>}
            />

            <Card>
              <SectionTitle
                title="Siswa perlu perhatian"
                description={`${activityAlerts} keaktifan di bawah ${data.activityAlert}%, ${masteryAlerts} belum tuntas di 3 mapel atau lebih`}
                href="/kepala-sekolah/monitoring"
              />
              {data.attention.length === 0 ? (
                <p className="text-sm text-ink-muted">Tidak ada siswa yang perlu perhatian khusus.</p>
              ) : (
                <ul className="space-y-2">
                  {data.attention.slice(0, 5).map((student) => (
                    <li key={student.id} className="rounded-xl bg-canvas px-3 py-2.5">
                      <p className="text-sm font-semibold">{student.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-ink-muted">{student.className}</span>
                        {student.activity !== null && <Badge tone="red">Aktif {formatPercent(Math.round(student.activity))}</Badge>}
                        {student.belowPassing >= 3 && <Badge tone="peach">{student.belowPassing} mapel belum tuntas</Badge>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        }
      />

      <Card>
        <SectionTitle
          title="Aktivitas guru"
          description={`Materi dan tugas baru dalam 7 hari terakhir, serta pekerjaan siswa yang sudah dinilai (tenggat lewat lebih dari ${data.gradingGraceDays} hari).`}
          href="/kepala-sekolah/evaluasi-guru"
          linkLabel="Evaluasi guru"
        />
        <ul className="divide-y divide-line md:hidden">
          {data.teacherActivity.map((teacher) => {
            const rate = percent(teacher.graded, teacher.submitted);
            const low = teacher.submitted > 0 && rate < GRADED_ALERT;
            return (
              <li key={teacher.name} className="py-3">
                <p className="font-semibold wrap-break-word">{teacher.name}</p>
                <p className="text-xs text-ink-muted">
                  {teacher.courses} kelas · {teacher.materials} materi baru · {teacher.assignments} tugas baru
                </p>
                {teacher.submitted === 0 ? (
                  <p className="mt-2 text-xs text-ink-muted">Belum ada pekerjaan siswa</p>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <Meter value={rate} label={`Sudah dinilai ${teacher.name}`} tone={low ? "peach" : "lime"} className="max-w-40 flex-1" />
                    <span className="text-xs font-semibold tabular-nums">
                      {teacher.graded}/{teacher.submitted} dinilai
                    </span>
                    {low && <Badge tone="peach">Perlu dicek</Badge>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="hidden md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] text-ink-muted">
                <th scope="col" className="pb-3 font-bold">Guru</th>
                <th scope="col" className="pb-3 text-right font-bold">Materi baru</th>
                <th scope="col" className="pb-3 text-right font-bold">Tugas baru</th>
                <th scope="col" className="pb-3 pl-6 font-bold">Sudah dinilai</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.teacherActivity.map((teacher) => {
                const rate = percent(teacher.graded, teacher.submitted);
                const low = teacher.submitted > 0 && rate < GRADED_ALERT;
                return (
                  <tr key={teacher.name}>
                    <th scope="row" className="py-3 pr-3 text-left font-semibold">
                      {teacher.name}
                      <span className="block text-xs font-normal text-ink-muted">{teacher.courses} kelas</span>
                    </th>
                    <td className="py-3 text-right tabular-nums">{teacher.materials}</td>
                    <td className="py-3 text-right tabular-nums">{teacher.assignments}</td>
                    <td className="py-3 pl-6">
                      {teacher.submitted === 0 ? (
                        <span className="text-ink-muted">Belum ada pekerjaan</span>
                      ) : (
                        <div className="flex items-center gap-3">
                          <Meter value={rate} label={`Sudah dinilai ${teacher.name}`} tone={low ? "peach" : "lime"} className="max-w-32" />
                          <span className="text-xs font-semibold whitespace-nowrap tabular-nums">
                            {teacher.graded}/{teacher.submitted}
                          </span>
                          {low && <Badge tone="peach">Perlu dicek</Badge>}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <SectionTitle title="Pengumuman sekolah" href="/kepala-sekolah/pengumuman" linkLabel="Semua" />
        {data.announcements.length === 0 ? (
          <p className="text-sm text-ink-muted">Belum ada pengumuman.</p>
        ) : (
          <AnnouncementList items={data.announcements} href="/kepala-sekolah/pengumuman" layout="grid" />
        )}
      </Card>

      <TipCard text={ROLE_TIPS.KEPALA_SEKOLAH} className="lg:hidden" />
    </div>
  );
}
