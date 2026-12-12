import { ArrowLeft, ArrowRight, CalendarClock, Clock3, Hourglass, ListChecks, RotateCcw, Timer } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AttemptReview } from "@/components/assessments/question-card";
import { StartAttempt } from "@/components/assessments/start-attempt";
import { Foxy } from "@/components/brand/foxy";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ASSESSMENT_TYPE, assessmentPhase, quizState, resultsVisible } from "@/lib/assessments";
import { requireStudent } from "@/lib/auth/dal";
import { finalizeExpiredAttempts, getAttemptReview, getStudentAssessment } from "@/lib/courses/assessments";
import { formatDateTime, formatTime } from "@/lib/datetime";
import { prisma } from "@/lib/prisma";
import { formatDecimal } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/siswa/ujian/[id]">): Promise<Metadata> {
  const user = await requireStudent();
  const { id } = await params;
  const found = await getStudentAssessment(id, user.studentId);
  return { title: found?.assessment.title ?? "Kuis" };
}

export default async function StudentAssessmentPage({ params, searchParams }: PageProps<"/siswa/ujian/[id]">) {
  const user = await requireStudent();
  const { id } = await params;
  const { selesai } = await searchParams;
  const found = await getStudentAssessment(id, user.studentId);
  if (!found) notFound();
  const { assessment, course } = found;
  await finalizeExpiredAttempts({ assessmentId: assessment.id, studentId: user.studentId });
  const now = new Date();

  const attempts = await prisma.assessmentAttempt.findMany({
    where: { assessmentId: assessment.id, studentId: user.studentId },
    orderBy: { number: "asc" },
    select: { id: true, number: true, status: true, totalScore: true, deadlineAt: true, submittedAt: true },
  });
  const state = quizState(assessment, attempts, now);
  const phase = assessmentPhase(assessment, now);
  const visible = resultsVisible(assessment, now);
  const running = attempts.find((a) => a.status === "IN_PROGRESS" && a.deadlineAt > now);
  const finished = attempts.filter((a) => a.status !== "IN_PROGRESS");
  const best = finished.filter((a) => a.status === "GRADED" && a.totalScore !== null).sort((a, b) => b.totalScore! - a.totalScore!)[0];
  const left = assessment.maxAttempts - attempts.length;
  const canStart = phase === "buka" && !running && left > 0 && assessment._count.questions > 0;
  const showKey = visible && Boolean(best) && (phase === "tutup" || left <= 0);
  const review = showKey && best ? await getAttemptReview(best.id) : null;

  const facts = [
    { icon: Timer, label: "Durasi", value: `${assessment.durationMinutes} menit` },
    { icon: ListChecks, label: "Jumlah soal", value: `${assessment._count.questions} soal` },
    { icon: RotateCcw, label: "Kesempatan", value: assessment.maxAttempts === 1 ? "1 kali" : `${assessment.maxAttempts} kali, nilai tertinggi dipakai` },
    { icon: CalendarClock, label: "Dibuka", value: formatDateTime(assessment.opensAt) },
    { icon: Clock3, label: "Ditutup", value: formatDateTime(assessment.closesAt) },
    {
      icon: Hourglass,
      label: "Nilai terlihat",
      value: assessment.showResults === "IMMEDIATELY" ? "Begitu selesai" : assessment.showResults === "AFTER_CLOSE" ? "Setelah kuis ditutup" : "Setelah guru merilis",
    },
  ];
  const waitingNote =
    state.key === "koreksi"
      ? "Nilai keluar setelah gurumu mengoreksi jawaban uraian."
      : assessment.showResults === "AFTER_CLOSE"
        ? `Nilai muncul setelah kuis ditutup ${formatDateTime(assessment.closesAt)}.`
        : "Nilai muncul setelah gurumu merilis hasil.";

  return (
    <>
      <Link href={`/siswa/kelas/${course.id}?tab=kuis`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft className="size-4" aria-hidden />
        {course.subject.name}
      </Link>
      <div className="mb-6">
        <p className="font-display text-xs font-bold text-primary-600">{ASSESSMENT_TYPE[assessment.type].label}</p>
        <h1 className="mt-1 font-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{assessment.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone={state.tone}>{state.label}</Badge>
          <Badge tone="outline">Tutup {formatDateTime(assessment.closesAt)}</Badge>
          <Badge tone="slate">{course.teacher.user.name}</Badge>
        </div>
      </div>

      {selesai === "1" && finished.length > 0 && (
        <Alert kind="success" className="mb-6">
          Jawabanmu sudah terkumpul. {visible && best ? "Nilaimu sudah keluar." : waitingNote}
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 space-y-6 xl:col-span-7">
          <Card>
            <CardHeader title="Tentang kuis ini" />
            {assessment.description && <p className="mb-5 text-[15px] leading-relaxed whitespace-pre-line text-ink">{assessment.description}</p>}
            <dl className="grid gap-3 sm:grid-cols-2">
              {facts.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-start gap-3 rounded-2xl bg-canvas p-3.5">
                  <Icon className="mt-0.5 size-[18px] shrink-0 text-primary-600" aria-hidden />
                  <div>
                    <dt className="text-xs text-ink-muted">{label}</dt>
                    <dd className="text-sm font-semibold">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </Card>

          {review ? (
            <section aria-labelledby="pembahasan">
              <h2 id="pembahasan" className="mb-3 font-display text-lg font-bold">
                Pembahasan{assessment.maxAttempts > 1 && ` pengerjaan ke-${review.attempt.number}`}
              </h2>
              <AttemptReview items={review.items} />
            </section>
          ) : (
            best &&
            visible && (
              <Card>
                <CardHeader title="Pembahasan" description={left > 0 ? "Kunci jawaban tampil setelah kuis ditutup atau kesempatanmu habis." : "Kunci jawaban tampil setelah kuis ditutup."} />
              </Card>
            )
          )}
        </div>

        <div className="min-w-0 space-y-6 xl:col-span-5">
          {best && visible && (
            <section className="rounded-2xl bg-secondary-300 p-5 sm:p-6" aria-labelledby="nilai-kuis">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p id="nilai-kuis" className="font-display text-xs font-bold text-secondary-900">
                    Nilaimu
                  </p>
                  <p className="mt-1 font-display text-5xl font-extrabold text-secondary-950">
                    {formatDecimal(best.totalScore!)}
                    <span className="ml-1 text-base font-semibold text-secondary-900">/100</span>
                  </p>
                  <p className="mt-1 text-sm text-secondary-900">
                    {best.totalScore! >= course.passingScore ? "Tuntas" : "Belum tuntas"}, nilai minimal {course.passingScore}
                  </p>
                </div>
                {best.totalScore! >= course.passingScore && <Foxy variant="cheer" alt="" sizes="96px" className="h-24 w-auto shrink-0" />}
              </div>
              {finished.length > 1 && (
                <ul className="mt-4 space-y-1.5 rounded-2xl bg-white/80 p-4 text-sm">
                  {finished.map((a) => (
                    <li key={a.id} className="flex justify-between gap-3">
                      <span className="text-ink-muted">Pengerjaan ke-{a.number}</span>
                      <span className="font-semibold">{a.totalScore !== null ? formatDecimal(a.totalScore) : "Menunggu koreksi"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {running && (
            <Card surface="bg-periwinkle-100">
              <CardHeader title="Kamu sedang mengerjakan" description={`Waktumu berakhir pukul ${formatTime(running.deadlineAt)} WIB. Jawaban yang sudah kamu isi tersimpan.`} />
              <ButtonLink href={`/siswa/ujian/${assessment.id}/kerjakan`} className="w-full">
                Lanjutkan mengerjakan
                <ArrowRight aria-hidden />
              </ButtonLink>
            </Card>
          )}

          {canStart && (
            <Card>
              <CardHeader
                title={finished.length ? "Masih ada kesempatan" : "Siap mengerjakan?"}
                description={finished.length ? `Sisa ${left} kali lagi. Nilai tertinggi yang dipakai.` : `Kuis dibuka sampai ${formatDateTime(assessment.closesAt)}.`}
              />
              <StartAttempt assessmentId={assessment.id} minutes={assessment.durationMinutes} retake={finished.length > 0} />
            </Card>
          )}

          {phase === "akan" && (
            <Card surface="bg-periwinkle-100">
              <CardHeader title={`Dibuka ${formatDateTime(assessment.opensAt)}`} description="Kembali ke halaman ini saat kuis sudah dibuka. Siapkan materinya dari sekarang." />
            </Card>
          )}

          {finished.length > 0 && !(best && visible) && (
            <Card surface="bg-peach-100">
              <CardHeader title={state.key === "koreksi" ? "Menunggu koreksi" : "Nilai belum dibuka"} description={waitingNote} />
            </Card>
          )}

          {state.key === "terlewat" && (
            <Card>
              <CardHeader title="Kamu tidak mengerjakan kuis ini" description="Kuis sudah ditutup. Kalau ada kendala, bicarakan dengan gurumu." />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
