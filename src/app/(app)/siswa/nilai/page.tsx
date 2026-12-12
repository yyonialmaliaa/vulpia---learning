import { Award, BookCheck, ClipboardList, Medal, PenLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { resultsVisible } from "@/lib/assessments";
import { requireStudent } from "@/lib/auth/dal";
import { getStudentCourses } from "@/lib/courses/student";
import { formatShortDate } from "@/lib/datetime";
import { COMPONENTS, computeCourseGrades, getWeights, predicate } from "@/lib/grades";
import { prisma } from "@/lib/prisma";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn, formatDecimal } from "@/lib/utils";

export const metadata: Metadata = { title: "Nilai Saya" };

const PREDICATE_TONE: Record<string, BadgeTone> = { A: "lime", B: "periwinkle", C: "amber", D: "red" };

export default async function StudentGradesPage({ searchParams }: PageProps<"/siswa/nilai">) {
  const user = await requireStudent();
  const { mapel } = await searchParams;
  const { semester, courses } = await getStudentCourses(user.studentId);
  const header = <PageHeader title="Nilai Saya" description="Nilai akhir per mapel, nilai sementara selama semester berjalan, dan komentar dari guru." />;
  if (!semester || courses.length === 0) {
    return (
      <>
        {header}
        <Card>
          <EmptyState title="Belum ada nilai" description="Nilai muncul setelah kamu masuk rombel dan mulai mengerjakan tugas." />
        </Card>
      </>
    );
  }

  const now = new Date();
  const courseIds = courses.map((c) => c.id);
  const [weights, details, finals, submissions, attempts] = await Promise.all([
    getWeights(semester.academicYearId),
    prisma.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, passingScore: true } }),
    prisma.finalGrade.findMany({ where: { studentId: user.studentId, courseId: { in: courseIds }, status: "FINALIZED" }, select: { courseId: true, score: true, predicate: true, description: true } }),
    prisma.submission.findMany({
      where: { studentId: user.studentId, status: "GRADED", score: { not: null }, assignment: { courseId: { in: courseIds } } },
      orderBy: { gradedAt: "desc" },
      take: 40,
      select: { id: true, score: true, feedback: true, gradedAt: true, assignment: { select: { id: true, title: true, courseId: true } } },
    }),
    prisma.assessmentAttempt.findMany({
      where: { studentId: user.studentId, status: "GRADED", totalScore: { not: null }, assessment: { courseId: { in: courseIds } } },
      orderBy: { submittedAt: "desc" },
      select: { totalScore: true, submittedAt: true, assessment: { select: { id: true, title: true, courseId: true, showResults: true, resultsReleasedAt: true } } },
    }),
  ]);
  const kktpOf = new Map(details.map((d) => [d.id, d.passingScore]));
  const finalOf = new Map(finals.map((f) => [f.courseId, f]));
  const estimates = new Map(
    await Promise.all(courseIds.map(async (id) => [id, (await computeCourseGrades(id, [user.studentId], weights, { releasedOnly: true, now }))[0]] as const)),
  );

  const cards = courses.map((course) => {
    const final = finalOf.get(course.id);
    const estimate = estimates.get(course.id)!;
    const score = final?.score ?? estimate.final;
    const kktp = kktpOf.get(course.id) ?? 75;
    return { course, final, estimate, score, kktp, grade: final?.predicate ?? (score === null ? null : predicate(score, kktp)) };
  });
  const scored = cards.filter((c) => c.score !== null);
  const average = scored.length ? scored.reduce((s, c) => s + c.score!, 0) / scored.length : null;

  const bestAttempt = new Map<string, (typeof attempts)[number]>();
  for (const attempt of attempts) {
    if (!resultsVisible(attempt.assessment, now)) continue;
    const current = bestAttempt.get(attempt.assessment.id);
    if (!current || attempt.totalScore! > current.totalScore!) bestAttempt.set(attempt.assessment.id, attempt);
  }
  const subjectOf = new Map(courses.map((c) => [c.id, c.subject.name]));
  const history = [
    ...submissions.map((s) => ({ key: `t-${s.id}`, kind: "Tugas", title: s.assignment.title, courseId: s.assignment.courseId, score: s.score!, feedback: s.feedback, at: s.gradedAt ?? now, href: `/siswa/tugas/${s.assignment.id}` })),
    ...[...bestAttempt.values()].map((a) => ({ key: `k-${a.assessment.id}`, kind: "Kuis", title: a.assessment.title, courseId: a.assessment.courseId, score: a.totalScore!, feedback: null, at: a.submittedAt ?? now, href: `/siswa/ujian/${a.assessment.id}` })),
  ]
    .filter((h) => typeof mapel !== "string" || h.courseId === mapel)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 30);

  return (
    <>
      {header}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Rata-rata" value={average === null ? "-" : formatDecimal(average)} icon={Award} tone="lime" hint="Dari semua mapel" />
        <StatTile label="Mapel tuntas" value={scored.filter((c) => c.score! >= c.kktp).length} suffix={`/ ${courses.length}`} icon={BookCheck} tone="violet" hint="Sudah mencapai KKTP" />
        <StatTile label="Nilai akhir keluar" value={finals.length} suffix={`/ ${courses.length}`} icon={Medal} tone="periwinkle" hint="Sudah difinalisasi guru" />
        <StatTile label="Pekerjaan dinilai" value={submissions.length + bestAttempt.size} icon={ClipboardList} tone="peach" hint="Tugas dan kuis semester ini" />
      </div>

      <ul className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ course, final, estimate, score, kktp, grade }) => (
          <li key={course.id} className="relative overflow-hidden rounded-2xl bg-white p-5 shadow-card">
            <span className={cn("absolute inset-x-5 top-0 h-1 rounded-b-full", CARD_TONES[subjectStyle(course.subject.code).tone].accent)} aria-hidden />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="wrap-break-word font-display text-base font-bold">{course.subject.name}</h2>
                <p className="wrap-break-word text-xs text-ink-muted">{course.teacher.user.name}</p>
              </div>
              <Badge tone={final ? "dark" : "outline"} className="shrink-0">
                {final ? "Nilai akhir" : "Sementara"}
              </Badge>
            </div>
            <div className="mt-4 flex items-end gap-3">
              <p className="font-display text-4xl leading-none font-extrabold">{score === null ? "-" : formatDecimal(score)}</p>
              {grade && <Badge tone={PREDICATE_TONE[grade]}>Predikat {grade}</Badge>}
            </div>
            <p className={cn("mt-1.5 text-xs", score !== null && score < kktp ? "text-red-600" : "text-ink-muted")}>
              {score === null ? "Belum ada nilai" : score >= kktp ? "Tuntas" : "Belum tuntas"}, KKTP {kktp}
            </p>
            {final?.description ? (
              <p className="mt-3 rounded-2xl bg-canvas p-3 text-sm leading-relaxed text-ink-soft">{final.description}</p>
            ) : (
              <dl className="mt-3 grid grid-cols-4 gap-1.5 text-center">
                {COMPONENTS.map((c) => (
                  <div key={c.key} className="rounded-xl bg-canvas px-1 py-1.5">
                    <dt className="text-[10px] font-semibold text-ink-muted">{c.key === "kuis" ? "Kuis" : c.label}</dt>
                    <dd className="font-display text-sm font-bold tabular-nums">{estimate.components[c.key].average === null ? "-" : formatDecimal(estimate.components[c.key].average!)}</dd>
                  </div>
                ))}
              </dl>
            )}
            <Link href={`/siswa/nilai?mapel=${course.id}#riwayat`} className="mt-3 inline-block text-sm font-semibold text-primary-700 hover:text-primary-800">
              Lihat rincian
            </Link>
          </li>
        ))}
      </ul>

      <section id="riwayat" className="scroll-mt-28">
        <Card>
          <CardHeader title="Riwayat nilai" description={typeof mapel === "string" ? subjectOf.get(mapel) : "Tugas dan kuis yang sudah dinilai"} />
          <div className="mb-4">
            <FilterChips
              label="Saring mapel"
              chips={[
                { key: "", label: "Semua", href: "/siswa/nilai#riwayat", active: typeof mapel !== "string" },
                ...courses.map((c) => ({ key: c.id, label: c.subject.name, href: `/siswa/nilai?mapel=${c.id}#riwayat`, active: mapel === c.id })),
              ]}
            />
          </div>
          {history.length === 0 ? (
            <p className="text-sm text-ink-muted">Belum ada nilai di sini.</p>
          ) : (
            <ul className="divide-y divide-line">
              {history.map((item) => {
                const kktp = kktpOf.get(item.courseId) ?? 75;
                return (
                  <li key={item.key}>
                    <Link href={item.href} className="flex items-start gap-3 py-3 transition hover:bg-canvas/70">
                      <span className={cn("grid size-10 shrink-0 place-items-center rounded-2xl", item.kind === "Tugas" ? "bg-peach-200 text-tertiary-900" : "bg-periwinkle-200 text-periwinkle-700")}>
                        {item.kind === "Tugas" ? <ClipboardList className="size-4" aria-hidden /> : <PenLine className="size-4" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-break-word text-sm font-semibold">{item.title}</span>
                        <span className="block text-xs text-ink-muted">
                          {item.kind} · {subjectOf.get(item.courseId)} · {formatShortDate(item.at)}
                        </span>
                        {item.feedback && <span className="mt-1 block text-xs text-ink-soft">&ldquo;{item.feedback}&rdquo;</span>}
                      </span>
                      <Badge tone={item.score >= kktp ? "lime" : "red"} className="shrink-0 tabular-nums">
                        {formatDecimal(item.score)}
                      </Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>
    </>
  );
}
