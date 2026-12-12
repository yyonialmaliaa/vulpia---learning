"use client";

import { ArrowLeft, ArrowRight, Check, CloudOff, Flag, Loader2, Send, Timer } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { saveAnswers, submitAttempt, type AnswerInput } from "@/app/(app)/siswa/ujian/actions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { QuestionType } from "@/generated/prisma/enums";
import { QUESTION_TYPE } from "@/lib/assessments";
import { cn, formatDecimal } from "@/lib/utils";

export type RunnerQuestion = { id: string; type: QuestionType; prompt: string; points: number; options: { id: string; text: string }[] };
type Answer = { optionId?: string | null; essay?: string | null };

const LETTERS = "ABCDEF";
const clock = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

function countdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function isAnswered(answer: Answer | undefined) {
  return Boolean(answer?.optionId || answer?.essay?.trim());
}

export function AttemptRunner({
  attemptId,
  title,
  deadlineAt,
  serverNow,
  questions,
  initialAnswers,
}: {
  attemptId: string;
  title: string;
  deadlineAt: string;
  serverNow: string;
  questions: RunnerQuestion[];
  initialAnswers: Record<string, Answer>;
}) {
  const [answers, setAnswers] = useState(initialAnswers);
  const [current, setCurrent] = useState(0);
  const [flagged, setFlagged] = useState<Set<string>>(() => new Set());
  const [save, setSave] = useState<{ state: "idle" | "saving" | "saved" | "error"; at?: string }>({ state: "idle" });
  const [remaining, setRemaining] = useState(() => new Date(deadlineAt).getTime() - new Date(serverNow).getTime());
  const [confirming, setConfirming] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [submitting, startSubmit] = useTransition();

  const answersRef = useRef(initialAnswers);
  const dirty = useRef(new Map<string, AnswerInput>());
  const saving = useRef(false);
  const done = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const confirmRef = useRef<HTMLDivElement>(null);
  const actions = useRef({ flush: async () => {}, finish: () => {} });

  function schedule(ms: number) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => actions.current.flush(), ms);
  }

  async function flush() {
    if (saving.current || done.current || dirty.current.size === 0) return;
    const batch = [...dirty.current.values()];
    dirty.current.clear();
    saving.current = true;
    setSave({ state: "saving" });
    try {
      const result = await saveAnswers(attemptId, batch);
      if ("expired" in result) return finish();
      if ("error" in result) throw new Error(result.error);
      setSave({ state: "saved", at: result.savedAt });
    } catch {
      for (const entry of batch) if (!dirty.current.has(entry.questionId)) dirty.current.set(entry.questionId, entry);
      setSave({ state: "error" });
      schedule(5000);
    } finally {
      saving.current = false;
    }
    if (dirty.current.size) schedule(300);
  }

  function finish() {
    if (done.current) return;
    done.current = true;
    clearTimeout(timer.current);
    dirty.current.clear();
    const all = Object.entries(answersRef.current).map(([questionId, a]) => ({ questionId, optionId: a.optionId ?? null, essay: a.essay ?? null }));
    startSubmit(async () => {
      const result = await submitAttempt(attemptId, all);
      if (result?.error) {
        done.current = false;
        setSubmitError(result.error);
      }
    });
  }

  useEffect(() => {
    actions.current = { flush, finish };
  });

  useEffect(() => {
    const deadline = new Date(deadlineAt).getTime();
    const offset = new Date(serverNow).getTime() - Date.now();
    const id = setInterval(() => {
      const left = deadline - (Date.now() + offset);
      setRemaining(left);
      if (left <= 0) actions.current.finish();
    }, 1000);
    return () => clearInterval(id);
  }, [deadlineAt, serverNow]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") actions.current.flush();
    };
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!done.current && (dirty.current.size > 0 || saving.current)) event.preventDefault();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, []);

  function answer(questionId: string, value: Answer, delay: number) {
    const next = { ...answersRef.current, [questionId]: { ...answersRef.current[questionId], ...value } };
    answersRef.current = next;
    setAnswers(next);
    dirty.current.set(questionId, { questionId, optionId: next[questionId].optionId ?? null, essay: next[questionId].essay ?? null });
    schedule(delay);
  }

  function toggleFlag(id: string) {
    setFlagged((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function askFinish() {
    setConfirming(true);
    requestAnimationFrame(() => confirmRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  const question = questions[current];
  const answered = questions.filter((q) => isAnswered(answers[q.id])).length;
  const unanswered = questions.length - answered;
  const urgent = remaining < 5 * 60_000;

  return (
    <div>
      <div className="sticky top-[4.5rem] z-20 -mx-1 mb-5 px-1 pb-1">
        <div className="flex items-center gap-3 rounded-2xl bg-white p-2.5 pl-4 shadow-card sm:pl-5">
          <div className="min-w-0 flex-1">
            <p className="wrap-break-word font-display text-sm font-bold">{title}</p>
            <p className="flex items-center gap-1 text-xs text-ink-muted" aria-live="polite">
              {save.state === "saving" && (
                <>
                  <Loader2 className="size-3.5 animate-spin" aria-hidden /> Menyimpan...
                </>
              )}
              {save.state === "saved" && save.at && (
                <>
                  <Check className="size-3.5 text-secondary-700" aria-hidden /> Tersimpan {clock.format(new Date(save.at))}
                </>
              )}
              {save.state === "error" && (
                <span className="flex items-center gap-1 text-red-600">
                  <CloudOff className="size-3.5" aria-hidden /> Gagal menyimpan, mencoba lagi
                </span>
              )}
              {save.state === "idle" && `${answered} dari ${questions.length} soal terjawab`}
            </p>
          </div>
          <span
            role="timer"
            aria-label="Sisa waktu"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-display text-sm font-bold tabular-nums",
              urgent ? "bg-red-100 text-red-700" : "bg-primary-50 text-primary-800",
            )}
          >
            <Timer className="size-4" aria-hidden />
            {countdown(remaining)}
          </span>
          <Button size="sm" variant="inverted" onClick={askFinish} disabled={submitting}>
            Selesai
          </Button>
        </div>
      </div>

      {submitError && (
        <Alert kind="error" className="mb-5">
          {submitError}
        </Alert>
      )}
      {remaining <= 0 && !submitError && (
        <Alert kind="info" className="mb-5">
          Waktu habis. Jawabanmu sedang dikumpulkan.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <section className="min-w-0 rounded-2xl bg-white p-5 shadow-card sm:p-7 xl:col-span-8" aria-labelledby="soal-aktif">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <h2 id="soal-aktif" className="font-display text-sm font-bold text-primary-700">
              Soal {current + 1} dari {questions.length}
            </h2>
            <Badge tone={question.type === "ESSAY" ? "peach" : "periwinkle"}>{QUESTION_TYPE[question.type].label}</Badge>
            <Badge tone="outline">{formatDecimal(question.points)} poin</Badge>
          </div>
          <p className="text-base leading-relaxed whitespace-pre-line sm:text-lg">{question.prompt}</p>

          {question.type === "ESSAY" ? (
            <div className="mt-5">
              <label htmlFor={`essay-${question.id}`} className="sr-only">
                Jawaban soal {current + 1}
              </label>
              <textarea
                id={`essay-${question.id}`}
                key={question.id}
                rows={10}
                maxLength={10_000}
                value={answers[question.id]?.essay ?? ""}
                onChange={(e) => answer(question.id, { essay: e.target.value }, 1500)}
                placeholder="Tulis jawabanmu di sini."
                className="block min-h-48 w-full resize-y rounded-2xl bg-primary-50/70 px-4 py-3 text-[15px] leading-relaxed text-ink ring-1 ring-primary-100 ring-inset placeholder:text-ink-muted/70 focus:bg-white focus:ring-2 focus:ring-primary-400 focus:outline-none"
              />
            </div>
          ) : (
            <fieldset className="mt-5">
              <legend className="sr-only">Pilihan jawaban soal {current + 1}</legend>
              <div className="space-y-2.5">
                {question.options.map((option, i) => {
                  const checked = answers[question.id]?.optionId === option.id;
                  return (
                    <label
                      key={option.id}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-2xl p-3.5 ring-1 transition has-focus-visible:ring-2 has-focus-visible:ring-primary-400",
                        checked ? "bg-primary-50 ring-primary-300" : "bg-white ring-line hover:bg-canvas",
                      )}
                    >
                      <input type="radio" name={`q-${question.id}`} value={option.id} checked={checked} onChange={() => answer(question.id, { optionId: option.id }, 200)} className="sr-only" />
                      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full font-display text-sm font-bold", checked ? "bg-primary-500 text-white" : "bg-canvas text-ink-soft")}>
                        {question.type === "TRUE_FALSE" ? (i === 0 ? "B" : "S") : LETTERS[i]}
                      </span>
                      <span className="pt-1 text-[15px] leading-relaxed whitespace-pre-line">{option.text}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
            <Button variant="outline" size="sm" onClick={() => setCurrent((c) => c - 1)} disabled={current === 0}>
              <ArrowLeft aria-hidden />
              Sebelumnya
            </Button>
            <Button variant={flagged.has(question.id) ? "secondary" : "ghost"} size="sm" onClick={() => toggleFlag(question.id)} aria-pressed={flagged.has(question.id)}>
              <Flag aria-hidden />
              Ragu-ragu
            </Button>
            <span className="flex-1" />
            {current < questions.length - 1 ? (
              <Button size="sm" onClick={() => setCurrent((c) => c + 1)}>
                Berikutnya
                <ArrowRight aria-hidden />
              </Button>
            ) : (
              <Button size="sm" variant="inverted" onClick={askFinish}>
                Selesai
              </Button>
            )}
          </div>
        </section>

        <aside className="min-w-0 space-y-4 xl:col-span-4">
          <div className="rounded-2xl bg-white p-5 shadow-card sm:p-6">
            <h2 className="font-display text-base font-bold">Daftar soal</h2>
            <nav aria-label="Pindah soal" className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-10 xl:grid-cols-5">
              {questions.map((q, i) => {
                const filled = isAnswered(answers[q.id]);
                const flag = flagged.has(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrent(i)}
                    aria-current={i === current ? "step" : undefined}
                    aria-label={`Soal ${i + 1}${filled ? ", terjawab" : ", belum dijawab"}${flag ? ", ragu-ragu" : ""}`}
                    className={cn(
                      "grid aspect-square place-items-center rounded-xl font-display text-sm font-bold transition",
                      flag ? "bg-amber-200 text-amber-950" : filled ? "bg-primary-500 text-white" : "bg-canvas text-ink-soft hover:bg-primary-50",
                      i === current && "ring-2 ring-ink ring-offset-2",
                    )}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </nav>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-muted">
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-primary-500" aria-hidden /> Terjawab
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-amber-200" aria-hidden /> Ragu-ragu
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded bg-canvas ring-1 ring-line" aria-hidden /> Belum
              </span>
            </div>
          </div>

          {confirming && (
            <div ref={confirmRef} className="rounded-2xl bg-ink p-5 text-white shadow-pop sm:p-6">
              <h2 className="font-display text-base font-bold">Kumpulkan jawaban?</h2>
              <p className="mt-1 text-sm text-white/80">
                {unanswered > 0 ? `Masih ada ${unanswered} soal yang belum dijawab.` : "Semua soal sudah dijawab."}
                {flagged.size > 0 && ` ${flagged.size} soal masih kamu tandai ragu-ragu.`} Setelah dikumpulkan, jawaban tidak bisa diubah.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="lime" size="sm" onClick={finish} disabled={submitting}>
                  <Send aria-hidden />
                  {submitting ? "Mengumpulkan..." : "Ya, kumpulkan"}
                </Button>
                <Button variant="white" size="sm" onClick={() => setConfirming(false)} disabled={submitting}>
                  Periksa lagi
                </Button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
