import { Activity, Award, ClipboardCheck, Target } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CourseMonitorList } from "@/components/monitoring/course-monitor-list";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Meter } from "@/components/ui/meter";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { requireRole } from "@/lib/auth/dal";
import { ACTIVITY_ALERT } from "@/lib/data/activity";
import { getCourseMonitoring, type MonitoringRow } from "@/lib/data/monitoring";
import { getActiveSemester, semesterLabel } from "@/lib/data/period";
import { cn, formatDecimal, formatPercent } from "@/lib/utils";

export const metadata: Metadata = { title: "Monitoring Akademik" };

const mean = (values: (number | null)[]) => {
  const list = values.filter((v): v is number => v !== null);
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
};

function summarize(rows: MonitoringRow[]) {
  return {
    courses: rows.length,
    average: mean(rows.map((r) => r.average)),
    mastery: mean(rows.map((r) => r.mastery)),
    activity: mean(rows.map((r) => r.activity)),
    empty: rows.filter((r) => r.materials === 0).length,
    backlog: rows.reduce((s, r) => s + r.backlog, 0),
  };
}

export default async function PrincipalMonitoringPage({ searchParams }: PageProps<"/kepala-sekolah/monitoring">) {
  await requireRole("KEPALA_SEKOLAH");
  const { rombel } = await searchParams;
  const semester = await getActiveSemester();
  const header = <PageHeader title="Monitoring Akademik" description="Nilai, ketuntasan, dan keaktifan siswa per rombel dan per mapel, sampai ke tiap kelas." />;
  if (!semester) {
    return (
      <>
        {header}
        <Card>
          <EmptyState title="Belum ada semester aktif" />
        </Card>
      </>
    );
  }
  const { rows, gradingRate } = await getCourseMonitoring(semester.id);
  const school = summarize(rows);
  const groups = [...new Map(rows.map((r) => [r.classGroup.id, r.classGroup])).values()].map((g) => ({ ...g, ...summarize(rows.filter((r) => r.classGroup.id === g.id)) }));
  const subjects = [...new Map(rows.map((r) => [r.subject.code, r.subject])).values()]
    .map((s) => ({ ...s, ...summarize(rows.filter((r) => r.subject.code === s.code)) }))
    .sort((a, b) => (a.average ?? 101) - (b.average ?? 101));
  const selected = groups.find((g) => g.id === rombel);

  return (
    <>
      {header}
      <p className="-mt-3 mb-6 text-sm text-ink-muted">{semesterLabel(semester)}</p>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Rata-rata nilai" value={school.average === null ? "-" : formatDecimal(school.average)} icon={Award} tone="lime" hint="Tugas dan kuis yang sudah dinilai" />
        <StatTile label="Ketuntasan" value={school.mastery === null ? "-" : formatPercent(Math.round(school.mastery))} icon={Target} tone="violet" hint="Siswa di atas KKTP per kelas" />
        <StatTile label="Keaktifan" value={school.activity === null ? "-" : formatPercent(Math.round(school.activity))} icon={Activity} tone="periwinkle" hint="Tepat waktu mengumpulkan" />
        <StatTile label="Ketepatan menilai" value={gradingRate === null ? "-" : formatPercent(Math.round(gradingRate))} icon={ClipboardCheck} tone="peach" hint="Dinilai sepekan setelah tenggat" />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card padding="none" className="min-w-0 xl:col-span-7 xl:self-start">
          <div className="px-5 pt-5 sm:px-6 sm:pt-6">
            <CardHeader title="Per rombel" description="Pilih rombel untuk melihat tiap kelasnya." className="mb-2" />
          </div>
          <ul className="divide-y divide-line">
            {groups.map((g) => (
              <li key={g.id}>
                <Link
                  href={g.id === selected?.id ? "/kepala-sekolah/monitoring" : `/kepala-sekolah/monitoring?rombel=${g.id}#rincian`}
                  aria-current={g.id === selected?.id ? "true" : undefined}
                  className={cn("grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3 px-5 py-3 transition hover:bg-canvas/70 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:px-6", g.id === selected?.id && "bg-primary-50")}
                >
                  <span className="font-display text-sm font-bold">{g.name}</span>
                  <span className="min-w-0">
                    <span className="flex justify-between text-xs text-ink-muted">
                      <span>Rata-rata {g.average === null ? "-" : formatDecimal(g.average)}</span>
                      <span>Tuntas {g.mastery === null ? "-" : formatPercent(Math.round(g.mastery))}</span>
                    </span>
                    <Meter value={g.mastery ?? 0} label={`Ketuntasan ${g.name}`} tone={g.mastery !== null && g.mastery < 70 ? "red" : "lime"} size="sm" className="mt-1" />
                  </span>
                  <span className="col-span-2 flex flex-wrap gap-1.5 sm:col-span-1 sm:justify-end">
                    <Badge tone={g.activity !== null && g.activity < ACTIVITY_ALERT ? "amber" : "slate"}>Aktif {g.activity === null ? "-" : formatPercent(Math.round(g.activity))}</Badge>
                    {g.backlog > 0 && <Badge tone="red">{g.backlog} antre</Badge>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="min-w-0 xl:col-span-5 xl:self-start">
          <CardHeader title="Per mapel" description="Diurutkan dari rata-rata terendah." />
          <ul className="space-y-3">
            {subjects.map((s) => (
              <li key={s.code}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="wrap-break-word font-semibold">{s.name}</span>
                  <span className="shrink-0 font-display font-bold tabular-nums">{s.average === null ? "-" : formatDecimal(s.average)}</span>
                </div>
                <Meter value={s.average ?? 0} label={`Rata-rata ${s.name}`} tone={s.average !== null && s.average < 75 ? "red" : "violet"} size="sm" className="mt-1" />
                <p className="mt-0.5 text-xs text-ink-muted">
                  {s.courses} kelas · keaktifan {s.activity === null ? "-" : formatPercent(Math.round(s.activity))}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {selected && (
        <section id="rincian" className="mt-8 scroll-mt-28" aria-labelledby="rincian-rombel">
          <h2 id="rincian-rombel" className="mb-3 font-display text-lg font-bold">
            Kelas di {selected.name}
          </h2>
          <CourseMonitorList rows={rows.filter((r) => r.classGroup.id === selected.id)} />
        </section>
      )}
    </>
  );
}
