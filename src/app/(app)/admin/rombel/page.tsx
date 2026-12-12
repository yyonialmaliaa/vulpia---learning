import { ArrowRight, Plus, School, UserRoundX, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StructureTabs } from "@/components/admin/structure-tabs";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SectionTitle } from "@/components/ui/section-title";
import { StatTile } from "@/components/ui/stat-tile";
import { GRADE_LABEL, GRADES } from "@/lib/admin/class-groups";
import { requireRole } from "@/lib/auth/dal";
import { PERIOD_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { cn, formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Kelas & Rombel" };

const GRADE_TILE: Record<number, string> = {
  10: "bg-secondary-300 text-secondary-950",
  11: "bg-periwinkle-100 text-periwinkle-700",
  12: "bg-peach-200 text-tertiary-900",
};

export default async function ClassGroupsPage({ searchParams }: PageProps<"/admin/rombel">) {
  await requireRole("ADMIN");
  const { tahun } = await searchParams;

  const years = await prisma.academicYear.findMany({ orderBy: { startDate: "desc" }, select: { id: true, name: true, status: true } });
  const year = years.find((y) => y.id === tahun) ?? years.find((y) => y.status === "ACTIVE") ?? years[0];
  if (!year) {
    return (
      <>
        <PageHeader title="Kelas & Rombel" />
        <StructureTabs active="rombel" />
        <Card>
          <EmptyState title="Belum ada tahun ajaran" description="Buka tahun ajaran dulu di menu Tahun Ajaran." />
        </Card>
      </>
    );
  }
  const readOnly = year.status === "ARCHIVED";

  const [groups, unplaced, placedCount] = await Promise.all([
    prisma.classGroup.findMany({
      where: { academicYearId: year.id },
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        gradeLevel: true,
        room: true,
        major: { select: { code: true, name: true } },
        homeroomTeacher: { select: { user: { select: { name: true } } } },
        _count: { select: { enrollments: true } },
      },
    }),
    prisma.student.findMany({
      where: { status: "AKTIF", user: { isActive: true }, enrollments: { none: { academicYearId: year.id } } },
      orderBy: { user: { name: "asc" } },
      take: 6,
      select: { id: true, user: { select: { name: true, nomorInduk: true } } },
    }),
    prisma.classEnrollment.count({ where: { academicYearId: year.id } }),
  ]);
  const unplacedCount = readOnly
    ? 0
    : await prisma.student.count({ where: { status: "AKTIF", user: { isActive: true }, enrollments: { none: { academicYearId: year.id } } } });

  return (
    <>
      <PageHeader
        title="Kelas & Rombel"
        description="Rombongan belajar per tahun ajaran, wali kelasnya, dan siswa di dalamnya. Kelas mapel tiap rombel dibuat lewat penugasan dari kurikulum."
        actions={
          !readOnly && (
            <ButtonLink href={`/admin/rombel/baru?tahun=${year.id}`}>
              <Plus aria-hidden />
              Tambah rombel
            </ButtonLink>
          )
        }
      />

      <StructureTabs active="rombel" />

      <nav aria-label="Pilih tahun ajaran" className="mb-6 flex flex-wrap gap-2">
        {years.map((y) => {
          const active = y.id === year.id;
          return (
            <Link
              key={y.id}
              href={`/admin/rombel?tahun=${y.id}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-3.5 py-2 text-sm font-medium transition",
                active ? "bg-ink text-white" : "bg-white text-ink-soft shadow-card hover:bg-primary-50 hover:text-primary-700",
              )}
            >
              {y.name}
              {y.status !== "ARCHIVED" && (
                <span className={cn("rounded-md px-1.5 py-0.5 text-[11px]", active ? "bg-white/15" : "bg-canvas")}>{PERIOD_STATUS[y.status].label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <StatTile label="Rombel" value={groups.length} icon={School} tone="violet" hint={`Tahun ajaran ${year.name}`} />
        <StatTile label="Siswa di rombel" value={formatNumber(placedCount)} icon={UsersRound} tone="lime" hint="Terdaftar di satu rombel" />
        {!readOnly && (
          <StatTile
            label="Belum punya rombel"
            value={unplacedCount}
            icon={UserRoundX}
            tone="peach"
            hint={unplacedCount ? "Tempatkan lewat halaman rombel tujuan" : "Semua siswa aktif sudah ditempatkan"}
            className="col-span-2 lg:col-span-1"
          />
        )}
      </div>

      {readOnly && (
        <p className="mb-6 rounded-2xl bg-white px-4 py-3 text-sm text-ink-soft shadow-card">
          Tahun ajaran ini sudah diarsipkan, jadi rombelnya hanya bisa dilihat.
        </p>
      )}

      {unplaced.length > 0 && (
        <section className="mb-6 rounded-2xl bg-peach-200 p-5 sm:p-6" aria-labelledby="belum-rombel">
          <h2 id="belum-rombel" className="font-display text-lg font-extrabold">
            {unplacedCount} siswa belum punya rombel
          </h2>
          <p className="mt-1 text-sm text-ink-soft">Mereka belum bisa melihat kelas dan jadwal. Buka rombel tujuan, lalu pakai Tambah siswa.</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {unplaced.map((s) => (
              <li key={s.id} className="rounded-lg bg-white/80 px-3 py-1.5 text-sm font-medium">
                {s.user.name}
                {s.user.nomorInduk && <span className="ml-1.5 text-xs font-normal text-ink-soft">{s.user.nomorInduk}</span>}
              </li>
            ))}
            {unplacedCount > unplaced.length && (
              <li className="rounded-full px-3.5 py-1.5 text-sm text-ink-soft">dan {unplacedCount - unplaced.length} lainnya</li>
            )}
          </ul>
        </section>
      )}

      {groups.length === 0 ? (
        <Card>
          <EmptyState
            title="Belum ada rombel"
            description={readOnly ? "Tahun ajaran ini tidak punya rombel." : "Tambahkan rombel pertama untuk tahun ajaran ini."}
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {GRADES.filter((g) => groups.some((x) => x.gradeLevel === g)).map((grade) => {
            const list = groups.filter((g) => g.gradeLevel === grade);
            return (
              <section key={grade} aria-labelledby={`tingkat-${grade}`}>
                <SectionTitle
                  id={`tingkat-${grade}`}
                  title={`Kelas ${GRADE_LABEL[grade]}`}
                  description={`${list.length} rombel · ${list.reduce((sum, g) => sum + g._count.enrollments, 0)} siswa`}
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map((group) => (
                    <Link
                      key={group.id}
                      href={`/admin/rombel/${group.id}`}
                      className="group flex flex-col rounded-2xl bg-white p-5 shadow-card transition duration-200 hover:ring-1 hover:ring-primary-200"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn("grid size-11 place-items-center rounded-2xl font-display text-sm font-extrabold", GRADE_TILE[grade])}>
                          {GRADE_LABEL[grade]}
                        </span>
                        {group.room && <span className="rounded-full bg-canvas px-2.5 py-1 font-display text-xs font-semibold text-ink-soft">{group.room}</span>}
                      </div>
                      <h3 className="mt-4 font-display text-lg leading-snug font-extrabold">{group.name}</h3>
                      <p className="mt-0.5 wrap-break-word text-xs text-ink-muted">{group.major?.name ?? "Tanpa jurusan"}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <Badge tone={group._count.enrollments ? "slate" : "peach"}>{group._count.enrollments} siswa</Badge>
                        <Badge tone={group.homeroomTeacher ? "slate" : "peach"}>
                          {group.homeroomTeacher ? `Wali: ${group.homeroomTeacher.user.name.split(",")[0]}` : "Wali kelas belum ada"}
                        </Badge>
                      </div>
                      <span className="mt-auto inline-flex items-center gap-1.5 self-end pt-5 font-display text-xs font-bold text-primary-700">
                        {readOnly ? "Lihat rombel" : "Kelola rombel"}
                        <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" aria-hidden />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
