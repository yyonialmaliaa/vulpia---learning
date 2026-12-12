import { Activity, Award, CheckCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { requireTeacher } from "@/lib/auth/dal";
import { ACTIVITY_ALERT } from "@/lib/data/activity";
import { getHomeroomGroups, getHomeroomOverview } from "@/lib/data/homeroom";
import { STUDENT_STATUS } from "@/lib/labels";
import { cn, formatDecimal, formatPercent } from "@/lib/utils";

export const metadata: Metadata = { title: "Wali Kelas" };

export default async function HomeroomPage({ searchParams }: PageProps<"/guru/wali-kelas">) {
  const user = await requireTeacher();
  const { rombel } = await searchParams;
  const { semester, groups } = await getHomeroomGroups(user.teacherId);
  const header = <PageHeader title="Wali Kelas" description="Perkembangan siswa di rombel perwalianmu, kelengkapan nilai akhir tiap mapel, dan rapor." />;
  const group = groups.find((g) => g.id === rombel) ?? groups[0];
  if (!semester || !group) {
    return (
      <>
        {header}
        <Card>
          <EmptyState title="Kamu belum menjadi wali kelas" description="Admin menunjuk wali kelas dari halaman rombel." />
        </Card>
      </>
    );
  }
  const { students, subjects, courseCount } = await getHomeroomOverview(group.id, semester.id, semester.academicYearId);
  const withAverage = students.filter((s) => s.average !== null);
  const average = withAverage.length ? withAverage.reduce((sum, s) => sum + s.average!, 0) / withAverage.length : null;
  const withActivity = students.filter((s) => s.activity !== null);
  const activity = withActivity.length ? withActivity.reduce((sum, s) => sum + s.activity!, 0) / withActivity.length : null;
  const readySubjects = subjects.filter((s) => s.finalized >= students.length && students.length > 0).length;

  return (
    <>
      {header}
      {groups.length > 1 && (
        <div className="mb-6">
          <FilterChips label="Pilih rombel" surface="white" chips={groups.map((g) => ({ key: g.id, label: g.name, href: `/guru/wali-kelas?rombel=${g.id}`, active: g.id === group.id }))} />
        </div>
      )}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Siswa" value={students.length} icon={Users} tone="violet" hint={`${group.name}${group.major ? `, ${group.major.name}` : ""}`} />
        <StatTile label="Rata-rata nilai" value={average === null ? "-" : formatDecimal(average)} icon={Award} tone="lime" hint="Tugas dan kuis yang sudah dinilai" />
        <StatTile label="Keaktifan" value={activity === null ? "-" : formatPercent(Math.round(activity))} icon={Activity} tone="periwinkle" hint="Tepat waktu mengumpulkan" />
        <StatTile label="Nilai akhir lengkap" value={readySubjects} suffix={`/ ${courseCount} mapel`} icon={CheckCheck} tone="peach" hint="Sudah difinalisasi untuk semua siswa" />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card padding="none" className="min-w-0 xl:col-span-8 xl:self-start">
          <div className="px-5 pt-5 sm:px-6 sm:pt-6">
            <CardHeader title={`Siswa ${group.name}`} description="Buka rapor untuk melihat atau mencetak hasil belajar tiap siswa." className="mb-2" />
          </div>
          {students.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-ink-muted sm:px-6">Belum ada siswa di rombel ini.</p>
          ) : (
            <>
              <ul className="divide-y divide-line border-t border-line md:hidden">
                {students.map((s) => (
                  <li key={s.id} className="px-5 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block font-semibold wrap-break-word">{s.name}</span>
                        <span className="block text-xs text-ink-muted">
                          NIS {s.nis ?? "-"}
                          {s.status !== "AKTIF" && ` · ${STUDENT_STATUS[s.status].label}`}
                        </span>
                      </span>
                      <Link href={`/guru/wali-kelas/rapor/${s.id}`} className="shrink-0 text-sm font-semibold text-primary-700 hover:text-primary-800">
                        Rapor
                      </Link>
                    </div>
                    <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">Rata-rata</dt>
                        <dd className="font-semibold tabular-nums">{s.average === null ? "-" : formatDecimal(s.average)}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">Di bawah KKTP</dt>
                        <dd className={cn("font-semibold tabular-nums", s.below > 0 && "text-red-600")}>{s.below}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">Keaktifan</dt>
                        <dd className={cn("font-semibold tabular-nums", s.activity !== null && s.activity < ACTIVITY_ALERT && "text-red-600")}>
                          {s.activity === null ? "-" : formatPercent(Math.round(s.activity))}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">Nilai akhir</dt>
                        <dd className="font-semibold tabular-nums">
                          {s.finals}/{courseCount}
                        </dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            <div className="hidden md:block">
              <table className="w-full text-sm">
                <thead className="border-y border-line bg-canvas/60 text-left text-xs text-ink-muted">
                  <tr>
                    <th className="py-2 pr-3 pl-5 font-semibold sm:pl-6">Siswa</th>
                    <th className="px-3 py-2 text-right font-semibold">Rata-rata</th>
                    <th className="px-3 py-2 text-right font-semibold">Di bawah KKTP</th>
                    <th className="px-3 py-2 text-right font-semibold">Keaktifan</th>
                    <th className="px-3 py-2 text-right font-semibold">Nilai akhir</th>
                    <th className="py-2 pr-5 pl-3 sm:pr-6" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3 pl-5 sm:pl-6">
                        <span className="block font-semibold">{s.name}</span>
                        <span className="block text-xs text-ink-muted">
                          NIS {s.nis ?? "-"}
                          {s.status !== "AKTIF" && ` · ${STUDENT_STATUS[s.status].label}`}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{s.average === null ? "-" : formatDecimal(s.average)}</td>
                      <td className={cn("px-3 py-2.5 text-right tabular-nums", s.below > 0 && "font-semibold text-red-600")}>{s.below}</td>
                      <td className={cn("px-3 py-2.5 text-right tabular-nums", s.activity !== null && s.activity < ACTIVITY_ALERT && "font-semibold text-red-600")}>
                        {s.activity === null ? "-" : formatPercent(Math.round(s.activity))}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {s.finals}/{courseCount}
                      </td>
                      <td className="py-2.5 pr-5 pl-3 text-right sm:pr-6">
                        <Link href={`/guru/wali-kelas/rapor/${s.id}`} className="text-sm font-semibold text-primary-700 hover:text-primary-800">
                          Rapor
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </Card>

        <Card className="min-w-0 xl:col-span-4 xl:self-start">
          <CardHeader title="Nilai akhir per mapel" description="Mapel yang belum lengkap perlu difinalisasi guru pengampunya sebelum rapor dibagikan." />
          <ul className="divide-y divide-line">
            {subjects.map((s) => {
              const complete = students.length > 0 && s.finalized >= students.length;
              return (
                <li key={s.id} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-break-word text-sm font-semibold">{s.name}</span>
                    <span className="block wrap-break-word text-xs text-ink-muted">{s.teacher}</span>
                  </span>
                  <Badge tone={complete ? "lime" : s.finalized || s.drafts ? "amber" : "slate"}>
                    {complete ? "Lengkap" : s.finalized ? `${s.finalized}/${students.length} final` : s.drafts ? "Masih draf" : "Belum ada"}
                  </Badge>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}
