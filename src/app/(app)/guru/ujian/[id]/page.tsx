import { ArrowLeft, Award, Check, ChevronRight, ClipboardCheck, Library, Pencil, PenLine, Plus, Users, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DeleteAssessment, PublishAssessment, QuestionManager, ReleaseResults } from "@/components/assessments/assessment-forms";
import { OpensBadge } from "@/components/dashboard/due-badge";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChips } from "@/components/ui/filter-chips";
import { Meter } from "@/components/ui/meter";
import { StatTile } from "@/components/ui/stat-tile";
import { ASSESSMENT_TYPE, assessmentPhase, RESULT_VISIBILITY } from "@/lib/assessments";
import { requireTeacher } from "@/lib/auth/dal";
import { finalizeExpiredAttempts, getTeacherAssessment } from "@/lib/courses/assessments";
import { formatDateTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { formatDecimal, percent } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/guru/ujian/[id]">): Promise<Metadata> {
  const user = await requireTeacher();
  const { id } = await params;
  const found = await getTeacherAssessment(id, user.teacherId);
  return { title: found?.assessment.title ?? "Kuis" };
}

export default async function TeacherAssessmentPage({ params, searchParams }: PageProps<"/guru/ujian/[id]">) {
  const user = await requireTeacher();
  const { id } = await params;
  const query = await searchParams;
  const found = await getTeacherAssessment(id, user.teacherId);
  if (!found) notFound();
  const { assessment, course } = found;
  await finalizeExpiredAttempts({ assessmentId: assessment.id });
  const now = new Date();
  const editable = course.semester.status !== "ARCHIVED";
  const started = assessment._count.attempts > 0;
  const tab = query.tab === "soal" || query.tab === "hasil" ? query.tab : started ? "hasil" : "soal";
  const phase = assessmentPhase(assessment, now);
  const base = `/guru/ujian/${assessment.id}`;

  const items = await prisma.assessmentQuestion.findMany({
    where: { assessmentId: assessment.id },
    orderBy: { order: "asc" },
    select: { id: true, questionId: true, points: true, question: { select: { type: true, prompt: true, topic: true } } },
  });

  return (
    <>
      <Link href={`/guru/kelas/${course.id}?tab=kuis`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {course.subject.name} {course.classGroup.name}
      </Link>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-display text-xs font-bold text-primary-600">{ASSESSMENT_TYPE[assessment.type].label}</p>
          <h1 className="mt-1 font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{assessment.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {assessment.status === "PUBLISHED" ? <Badge tone="lime">Terbit</Badge> : <Badge tone="slate">Draf, belum terlihat siswa</Badge>}
            {assessment.status === "PUBLISHED" &&
              (phase === "akan" ? <OpensBadge at={assessment.opensAt} now={now} /> : phase === "buka" ? <Badge tone="violet">Sedang dibuka</Badge> : <Badge tone="slate">Ditutup</Badge>)}
            <Badge tone="outline">Tutup {formatDateTime(assessment.closesAt)}</Badge>
          </div>
        </div>
        {editable && (
          <ButtonLink href={`${base}/ubah`} variant="outline" className="self-start">
            <Pencil aria-hidden />
            Ubah pengaturan
          </ButtonLink>
        )}
      </div>

      {query.disimpan === "baru" && (
        <Alert kind="success" className="mb-6">
          Kuis tersimpan sebagai draf. Sekarang pilih soalnya, lalu terbitkan.
        </Alert>
      )}
      {query.disimpan === "ubah" && (
        <Alert kind="success" className="mb-6">
          Pengaturan kuis tersimpan.
        </Alert>
      )}
      {query.disimpan === "terbit" && (
        <Alert kind="success" className="mb-6">
          Kuis terbit. Siswa {course.classGroup.name} sudah mendapat notifikasi.
        </Alert>
      )}
      {query.dirilis === "1" && (
        <Alert kind="success" className="mb-6">
          Hasil dirilis. Siswa yang sudah dinilai mendapat notifikasi.
        </Alert>
      )}
      {typeof query.ditambah === "string" && (
        <Alert kind="success" className="mb-6">
          {query.ditambah === "1" ? "Soal ditambahkan ke kuis." : `${query.ditambah} soal ditambahkan ke kuis.`}
        </Alert>
      )}

      <div className="mb-6">
        <FilterChips
          label="Bagian kuis"
          surface="white"
          chips={[
            { key: "soal", label: "Soal", href: `${base}?tab=soal`, active: tab === "soal", count: items.length },
            { key: "hasil", label: "Hasil", href: `${base}?tab=hasil`, active: tab === "hasil", count: assessment._count.attempts },
          ]}
        />
      </div>

      {tab === "soal" ? (
        <div className="grid gap-6 xl:grid-cols-12">
          <Card className="min-w-0 xl:col-span-7 xl:self-start">
            <CardHeader
              title="Daftar soal"
              description={started ? "Siswa sudah mulai mengerjakan, jadi daftar soal dan poin dikunci." : "Atur urutan dan poin tiap soal."}
            />
            {editable && !started && (
              <div className="mb-4 flex flex-wrap gap-2">
                <ButtonLink href={`${base}/soal`} size="sm">
                  <Library aria-hidden />
                  Ambil dari bank soal
                </ButtonLink>
                <ButtonLink href={`/guru/ujian/bank/baru?mapel=${course.subject.id}&kuis=${assessment.id}`} size="sm" variant="outline">
                  <Plus aria-hidden />
                  Tulis soal baru
                </ButtonLink>
              </div>
            )}
            {items.length === 0 ? (
              <EmptyState title="Belum ada soal" description="Ambil soal dari bank soal atau tulis soal baru." />
            ) : (
              <QuestionManager
                assessmentId={assessment.id}
                editable={editable && !started}
                items={items.map((i) => ({ id: i.id, questionId: i.questionId, type: i.question.type, prompt: i.question.prompt, topic: i.question.topic, points: i.points }))}
              />
            )}
          </Card>

          <div className="min-w-0 space-y-6 xl:col-span-5">
            {editable && assessment.status === "DRAFT" && (
              <Card surface="bg-peach-100">
                <CardHeader title="Siap diterbitkan?" description="Siswa mendapat notifikasi begitu kuis terbit." />
                <ul className="mb-4 space-y-2 text-sm">
                  <Checklist ok={items.length > 0}>Minimal satu soal</Checklist>
                  <Checklist ok={assessment.closesAt > now}>Waktu tutup belum lewat</Checklist>
                </ul>
                <PublishAssessment assessmentId={assessment.id} ready={items.length > 0 && assessment.closesAt > now} />
              </Card>
            )}
            <SettingsCard assessment={assessment} />
            {editable && !started && (
              <Card>
                <CardHeader title="Hapus kuis" description="Hanya bisa selama belum ada siswa yang mengerjakan." />
                <DeleteAssessment assessmentId={assessment.id} />
              </Card>
            )}
          </div>
        </div>
      ) : (
        <Results assessmentId={assessment.id} course={course} assessment={assessment} items={items} editable={editable} />
      )}
    </>
  );
}

function Checklist({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span className={ok ? "grid size-5 place-items-center rounded-full bg-secondary-400 text-secondary-950" : "grid size-5 place-items-center rounded-full bg-white text-red-600"}>
        {ok ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
      </span>
      {children}
      <span className="sr-only">{ok ? "sudah" : "belum"}</span>
    </li>
  );
}

type Settings = NonNullable<Awaited<ReturnType<typeof getTeacherAssessment>>>["assessment"];

function SettingsCard({ assessment }: { assessment: Settings }) {
  const rows: [string, string][] = [
    ...(assessment.examSlot ? ([["Jadwal", assessment.examSlot.examPeriod.name]] as [string, string][]) : []),
    ["Dibuka", formatDateTime(assessment.opensAt)],
    ["Ditutup", formatDateTime(assessment.closesAt)],
    ["Durasi", `${assessment.durationMinutes} menit`],
    ["Kesempatan", assessment.maxAttempts === 1 ? "1 kali" : `${assessment.maxAttempts} kali, nilai tertinggi`],
    ["Urutan soal", assessment.shuffleQuestions ? "Diacak per siswa" : "Sesuai daftar"],
    ["Pilihan jawaban", assessment.shuffleOptions ? "Diacak" : "Sesuai urutan"],
    ["Nilai terlihat", RESULT_VISIBILITY[assessment.showResults].label],
  ];
  return (
    <Card>
      <CardHeader title="Pengaturan" />
      <dl className="divide-y divide-line text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2.5">
            <dt className="text-ink-muted">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {assessment.description && <p className="mt-4 rounded-2xl bg-canvas p-4 text-sm leading-relaxed whitespace-pre-line text-ink-soft">{assessment.description}</p>}
    </Card>
  );
}

type ResultsProps = {
  assessmentId: string;
  assessment: Settings;
  course: NonNullable<Awaited<ReturnType<typeof getTeacherAssessment>>>["course"];
  items: { questionId: string; points: number; question: { type: string; prompt: string } }[];
  editable: boolean;
};

async function Results({ assessmentId, assessment, course, items, editable }: ResultsProps) {
  const [enrollments, attempts] = await Promise.all([
    prisma.classEnrollment.findMany({
      where: { classGroupId: course.classGroupId, academicYearId: course.classGroup.academicYearId },
      orderBy: { student: { user: { name: "asc" } } },
      select: { student: { select: { id: true, user: { select: { name: true, nomorInduk: true } } } } },
    }),
    prisma.assessmentAttempt.findMany({
      where: { assessmentId },
      orderBy: { number: "asc" },
      select: { id: true, studentId: true, status: true, totalScore: true, submittedAt: true, answers: { select: { questionId: true, isCorrect: true, score: true } } },
    }),
  ]);
  const finished = attempts.filter((a) => a.status !== "IN_PROGRESS");
  const byStudent = new Map<string, typeof attempts>();
  for (const attempt of attempts) byStudent.set(attempt.studentId, [...(byStudent.get(attempt.studentId) ?? []), attempt]);
  const best = (list: typeof attempts) =>
    list.filter((a) => a.status === "GRADED" && a.totalScore !== null).sort((a, b) => b.totalScore! - a.totalScore!)[0] ?? null;

  const rows = enrollments.map(({ student }) => {
    const list = byStudent.get(student.id) ?? [];
    const top = best(list);
    const pending = list.find((a) => a.status === "SUBMITTED");
    const running = list.find((a) => a.status === "IN_PROGRESS");
    const link = pending ?? top ?? list.at(-1) ?? null;
    let badge: { tone: BadgeTone; label: string };
    if (pending) badge = { tone: "peach", label: "Perlu dikoreksi" };
    else if (top) badge = { tone: top.totalScore! >= course.passingScore ? "lime" : "red", label: `Nilai ${formatDecimal(top.totalScore!)}` };
    else if (running) badge = { tone: "violet", label: "Sedang mengerjakan" };
    else badge = { tone: "slate", label: "Belum mengerjakan" };
    return { student, link: link && link.status !== "IN_PROGRESS" ? link : null, badge, attempts: list.length, sort: pending ? 0 : top ? 2 : running ? 1 : 3 };
  });
  rows.sort((a, b) => a.sort - b.sort);

  const scores = rows.map((r) => best(byStudent.get(r.student.id) ?? [])).filter((a) => a !== null).map((a) => a.totalScore!);
  const average = scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : null;
  const passed = scores.filter((s) => s >= course.passingScore).length;
  const attempted = new Set(attempts.map((a) => a.studentId)).size;
  const pendingCount = attempts.filter((a) => a.status === "SUBMITTED").length;
  const awaitingRelease = assessment.showResults === "MANUAL" && assessment.status === "PUBLISHED" && !assessment.resultsReleasedAt;

  const analysis = items.map((item, index) => {
    const answers = finished.map((a) => a.answers.find((x) => x.questionId === item.questionId)).filter((x) => x !== undefined);
    if (item.question.type === "ESSAY") {
      const graded = answers.filter((a) => a.score !== null);
      const avg = graded.length ? graded.reduce((s, a) => s + a.score!, 0) / graded.length : null;
      return { number: index + 1, prompt: item.question.prompt, value: avg === null ? null : percent(avg, item.points), label: avg === null ? "Belum dikoreksi" : `Rata-rata ${formatDecimal(avg)}/${formatDecimal(item.points)}` };
    }
    const correct = answers.filter((a) => a.isCorrect).length;
    return { number: index + 1, prompt: item.question.prompt, value: finished.length ? percent(correct, finished.length) : null, label: `${correct} dari ${finished.length} benar` };
  });

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Sudah mengerjakan" value={attempted} icon={Users} tone="violet" hint={`Dari ${enrollments.length} siswa`} />
        <StatTile label="Rata-rata" value={average === null ? "-" : formatDecimal(average)} icon={Award} tone="lime" hint={`Dari ${scores.length} nilai`} />
        <StatTile label="Perlu dikoreksi" value={pendingCount} icon={ClipboardCheck} tone="peach" hint="Jawaban uraian belum dinilai" />
        <StatTile label="Tuntas" value={passed} icon={PenLine} tone="periwinkle" hint={`Nilai minimal ${course.passingScore}`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <Card padding="none" className="min-w-0 xl:col-span-7 xl:self-start">
          <div className="px-5 pt-5 sm:px-6 sm:pt-6">
            <CardHeader title="Hasil siswa" description="Yang perlu dikoreksi ada di urutan atas." className="mb-2" />
          </div>
          <ul className="divide-y divide-line">
            {rows.map(({ student, link, badge, attempts: count }) => {
              const content = (
                <>
                  <Avatar name={student.user.name} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block wrap-break-word text-sm font-semibold">{student.user.name}</span>
                    <span className="block text-xs text-ink-muted">
                      {link?.submittedAt ? `Selesai ${formatDateTime(link.submittedAt)}` : `NIS ${student.user.nomorInduk ?? "-"}`}
                      {count > 1 && ` · ${count} kali`}
                    </span>
                  </span>
                  <Badge tone={badge.tone}>{badge.label}</Badge>
                </>
              );
              return (
                <li key={student.id}>
                  {link ? (
                    <Link href={`/guru/ujian/${assessmentId}/hasil/${link.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-canvas/70 sm:px-6">
                      {content}
                      <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden />
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 px-5 py-3 sm:px-6">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="min-w-0 space-y-6 xl:col-span-5">
          {editable && awaitingRelease && (
            <Card surface="bg-periwinkle-100">
              <CardHeader title="Hasil belum dirilis" description={pendingCount ? `Masih ada ${pendingCount} pengerjaan yang perlu dikoreksi.` : "Semua pengerjaan sudah dinilai."} />
              <ReleaseResults assessmentId={assessmentId} />
            </Card>
          )}
          <Card>
            <CardHeader title="Analisis soal" description="Persentase jawaban benar. Soal dengan angka rendah mungkin perlu dibahas ulang." />
            {analysis.length === 0 ? (
              <p className="text-sm text-ink-muted">Belum ada soal.</p>
            ) : (
              <ol className="space-y-4">
                {analysis.map((row) => (
                  <li key={row.number}>
                    <div className="flex items-baseline gap-2 text-sm">
                      <span className="font-display font-bold text-primary-700">{row.number}.</span>
                      <span className="min-w-0 flex-1 wrap-break-word">{row.prompt}</span>
                      <span className="shrink-0 font-display font-bold tabular-nums">{row.value === null ? "-" : `${Math.round(row.value)}%`}</span>
                    </div>
                    <Meter value={row.value ?? 0} label={`Soal ${row.number}: ${row.label}`} tone={row.value !== null && row.value < 50 ? "red" : "lime"} size="sm" className="mt-1.5" />
                    <p className="mt-1 text-xs text-ink-muted">{row.label}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
