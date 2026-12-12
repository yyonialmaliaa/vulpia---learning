import type { Metadata } from "next";
import Link from "next/link";
import { CopyAssignments, TeacherPicker } from "@/components/curriculum/assignment-controls";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Meter } from "@/components/ui/meter";
import { PageHeader } from "@/components/ui/page-header";
import { GRADE_LABEL } from "@/lib/admin/class-groups";
import { requireRole } from "@/lib/auth/dal";
import { semesterLabel } from "@/lib/data/period";
import { PERIOD_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Kelas & Guru" };

export default async function AssignmentsPage({ searchParams }: PageProps<"/kurikulum/penugasan">) {
  await requireRole("KURIKULUM");
  const params = await searchParams;

  const semesters = await prisma.semester.findMany({
    where: { status: { in: ["ACTIVE", "PLANNED"] } },
    orderBy: { startDate: "asc" },
    select: { id: true, type: true, status: true, startDate: true, academicYearId: true, academicYear: { select: { name: true, curriculumId: true } } },
  });
  const semester = semesters.find((s) => s.id === params.semester) ?? semesters.find((s) => s.status === "ACTIVE") ?? semesters[0];
  if (!semester) {
    return (
      <>
        <PageHeader title="Kelas & Guru" />
        <Card>
          <EmptyState title="Belum ada semester yang bisa diatur" description="Minta admin membuka tahun ajaran baru dulu." />
        </Card>
      </>
    );
  }

  const [groups, items, courses, teachers, previous] = await Promise.all([
    prisma.classGroup.findMany({
      where: { academicYearId: semester.academicYearId },
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
      select: { id: true, name: true, gradeLevel: true, majorId: true, _count: { select: { enrollments: true } } },
    }),
    prisma.curriculumSubject.findMany({
      where: { curriculumId: semester.academicYear.curriculumId ?? "" },
      select: { subjectId: true, gradeLevel: true, majorId: true, weeklyHours: true, passingScore: true, subject: { select: { code: true, name: true } } },
      orderBy: { subject: { name: "asc" } },
    }),
    prisma.course.findMany({
      where: { semesterId: semester.id },
      select: { classGroupId: true, subjectId: true, teacherId: true, subject: { select: { code: true, name: true } } },
    }),
    prisma.teacher.findMany({ where: { user: { isActive: true } }, orderBy: { user: { name: "asc" } }, select: { id: true, user: { select: { name: true } } } }),
    prisma.semester.findFirst({
      where: { academicYearId: semester.academicYearId, startDate: { lt: semester.startDate } },
      orderBy: { startDate: "desc" },
      select: { type: true, academicYear: { select: { name: true } }, _count: { select: { courses: true } } },
    }),
  ]);

  const requiredFor = (group: { gradeLevel: number; majorId: string | null }) =>
    items.filter((item) => item.gradeLevel === group.gradeLevel && (item.majorId === null || item.majorId === group.majorId));
  const courseOf = new Map(courses.map((c) => [`${c.classGroupId}:${c.subjectId}`, c]));
  const hoursOf = (groupId: string, subjectId: string) => {
    const group = groups.find((g) => g.id === groupId);
    return group ? (requiredFor(group).find((i) => i.subjectId === subjectId)?.weeklyHours ?? 0) : 0;
  };

  const progress = groups.map((group) => {
    const required = requiredFor(group);
    return { group, required: required.length, filled: required.filter((i) => courseOf.has(`${group.id}:${i.subjectId}`)).length };
  });
  const totalRequired = progress.reduce((sum, p) => sum + p.required, 0);
  const totalFilled = progress.reduce((sum, p) => sum + p.filled, 0);
  const selected = groups.find((g) => g.id === params.rombel) ?? groups[0];

  const load = new Map<string, number>();
  for (const course of courses) load.set(course.teacherId, (load.get(course.teacherId) ?? 0) + hoursOf(course.classGroupId, course.subjectId));
  const teacherOptions = teachers.map((t) => ({ id: t.id, label: `${t.user.name} · ${load.get(t.id) ?? 0} JP` }));
  const busiest = [...teachers].map((t) => ({ name: t.user.name, hours: load.get(t.id) ?? 0 })).sort((a, b) => b.hours - a.hours);
  const maxHours = Math.max(24, ...busiest.map((t) => t.hours));

  const required = selected ? requiredFor(selected) : [];
  const extra = selected ? courses.filter((c) => c.classGroupId === selected.id && !required.some((i) => i.subjectId === c.subjectId)) : [];
  const href = (changes: Record<string, string>) => `/kurikulum/penugasan?${new URLSearchParams({ semester: semester.id, ...(selected && { rombel: selected.id }), ...changes })}`;

  return (
    <>
      <PageHeader
        title="Kelas & Guru"
        description="Tentukan guru pengampu tiap mapel di setiap rombel. Dari sini kelas mapel terbentuk, dan siswa otomatis ikut sesuai rombelnya."
      />

      <nav aria-label="Pilih semester" className="mb-6 flex flex-wrap gap-2">
        {semesters.map((s) => {
          const active = s.id === semester.id;
          return (
            <Link
              key={s.id}
              href={`/kurikulum/penugasan?semester=${s.id}`}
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

      {typeof params.disalin === "string" && (
        <Alert kind="success" className="mb-6">
          {params.disalin} penugasan disalin. Periksa rombel yang gurunya berbeda di semester ini, lalu ubah langsung di daftar mapel.
        </Alert>
      )}

      {courses.length === 0 && previous && previous._count.courses > 0 && (
        <section className="mb-6 rounded-2xl bg-periwinkle-100 p-5 sm:p-6" aria-labelledby="salin-penugasan">
          <h2 id="salin-penugasan" className="font-display text-lg font-extrabold">
            Semester ini belum punya penugasan
          </h2>
          <p className="mt-1 mb-4 text-sm text-ink-soft">
            Biasanya guru pengampu di semester genap sama dengan semester ganjil. Salin dulu, lalu ubah yang berbeda.
          </p>
          <CopyAssignments semesterId={semester.id} sourceLabel={semesterLabel(previous)} count={previous._count.courses} />
        </section>
      )}

      {groups.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada rombel" description="Admin perlu membuat rombel untuk tahun ajaran ini dulu." />
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="min-w-0 space-y-6 xl:col-span-8">
            <Card>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-extrabold">Kelengkapan penugasan</h2>
                  <p className="text-sm text-ink-muted">
                    {totalFilled} dari {totalRequired} mapel sudah punya guru
                  </p>
                </div>
                <span className="font-display text-2xl font-extrabold">{totalRequired ? Math.round((totalFilled / totalRequired) * 100) : 0}%</span>
              </div>
              <Meter value={totalFilled} max={totalRequired || 1} tone="lime" label="Kelengkapan penugasan" className="mt-3" />
              <nav aria-label="Pilih rombel" className="mt-5 flex flex-wrap gap-2">
                {progress.map(({ group, required: need, filled }) => {
                  const active = group.id === selected?.id;
                  const complete = need > 0 && filled === need;
                  return (
                    <Link
                      key={group.id}
                      href={href({ rombel: group.id })}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition",
                        active ? "bg-ink text-white" : "bg-canvas text-ink-soft hover:bg-primary-50 hover:text-primary-700",
                      )}
                    >
                      <span className={cn("size-2 rounded-full", complete ? "bg-secondary-500" : "bg-tertiary-500")} aria-hidden />
                      {group.name}
                      <span className="text-xs opacity-75">
                        {filled}/{need}
                      </span>
                    </Link>
                  );
                })}
              </nav>
            </Card>

            {selected && (
              <Card>
                <CardHeader
                  title={`Mapel ${selected.name}`}
                  description={`Kelas ${GRADE_LABEL[selected.gradeLevel]} · ${selected._count.enrollments} siswa · sesuai struktur kurikulum`}
                />
                {required.length === 0 ? (
                  <p className="text-sm text-ink-muted">Struktur kurikulum untuk tingkat dan jurusan ini belum diisi.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {required.map((item) => {
                      const course = courseOf.get(`${selected.id}:${item.subjectId}`);
                      const { icon: Icon, tone } = subjectStyle(item.subject.code);
                      return (
                        <li key={item.subjectId} className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", CARD_TONES[tone].tile)}>
                              <Icon className="size-5" aria-hidden />
                            </span>
                            <span className="min-w-0">
                              <span className="block wrap-break-word font-display font-bold">{item.subject.name}</span>
                              <span className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                                {item.weeklyHours} JP/pekan · KKTP {item.passingScore}
                                {!course && <Badge tone="peach">Belum ada guru</Badge>}
                              </span>
                            </span>
                          </div>
                          <TeacherPicker
                            key={`${semester.id}:${selected.id}:${item.subjectId}:${course?.teacherId ?? ""}`}
                            semesterId={semester.id}
                            classGroupId={selected.id}
                            subjectId={item.subjectId}
                            subjectName={item.subject.name}
                            current={course?.teacherId ?? ""}
                            teachers={teacherOptions}
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
                {extra.length > 0 && (
                  <p className="mt-4 rounded-2xl bg-canvas px-4 py-3 text-xs text-ink-soft">
                    Di luar struktur kurikulum: {extra.map((c) => c.subject.name).join(", ")}.
                  </p>
                )}
              </Card>
            )}
          </div>

          <Card className="min-w-0 xl:col-span-4 xl:self-start">
            <CardHeader title="Beban mengajar" description="Total JP per pekan semester ini." />
            <ul className="space-y-3">
              {busiest.map((t) => (
                <li key={t.name}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="wrap-break-word font-semibold">{t.name}</span>
                    <span className="shrink-0 text-xs text-ink-soft tabular-nums">{t.hours} JP</span>
                  </div>
                  <Meter value={t.hours} max={maxHours} tone={t.hours > 24 ? "peach" : "violet"} size="sm" label={`Beban mengajar ${t.name}`} className="mt-1.5" />
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-ink-muted">Bar berwarna oranye kalau melewati 24 JP per pekan.</p>
          </Card>
        </div>
      )}
    </>
  );
}
