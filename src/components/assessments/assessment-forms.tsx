"use client";

import { ArrowDown, ArrowUp, Megaphone, Plus, Save, Send, Trash2, X } from "lucide-react";
import { useActionState, useState } from "react";
import {
  addQuestions,
  deleteAssessment,
  gradeEssays,
  publishAssessment,
  releaseResults,
  saveAssessment,
  updateAssessmentQuestions,
} from "@/app/(app)/guru/ujian/actions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FIELD_COMPACT, FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import type { AssessmentType, Difficulty, QuestionType, ResultVisibility } from "@/generated/prisma/enums";
import { ASSESSMENT_TYPE, DIFFICULTY, QUESTION_TYPE, RESULT_VISIBILITY } from "@/lib/assessments";
import { submitWith } from "@/lib/form-submit";
import { formatDecimal } from "@/lib/utils";

export type AssessmentDefaults = {
  id?: string;
  title: string;
  type: AssessmentType;
  description: string;
  opensAt: string;
  closesAt: string;
  durationMinutes: number;
  maxAttempts: number;
  showResults: ResultVisibility;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  started: boolean;
};

export function AssessmentForm({ courseId, defaults, examSlot }: { courseId: string; defaults: AssessmentDefaults; examSlot?: { id: string; name: string } }) {
  const [state, action, pending] = useActionState(saveAssessment, undefined);
  const errors = state?.errors ?? {};
  const invalid = (field: keyof typeof errors) => ({ "aria-invalid": errors[field] ? true : undefined, "aria-describedby": `${field}-error` });

  return (
    <form onSubmit={submitWith(action)} className="space-y-6" noValidate>
      <input type="hidden" name="courseId" value={courseId} />
      {defaults.id && <input type="hidden" name="assessmentId" value={defaults.id} />}
      {examSlot && <input type="hidden" name="examSlotId" value={examSlot.id} />}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {examSlot && <Alert kind="info">Jenis dan waktunya mengikuti jadwal {examSlot.name} dari kurikulum. Kalau jadwal digeser, waktu ujian ini ikut menyesuaikan.</Alert>}

      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <div>
          <Label htmlFor="title">Judul</Label>
          <Input id="title" name="title" defaultValue={defaults.title} placeholder="Misalnya Kuis Struktur HTML" {...invalid("title")} />
          <FieldError id="title-error" message={errors.title} />
        </div>
        <div>
          <Label htmlFor="type">Jenis</Label>
          <Select id="type" name="type" defaultValue={defaults.type} disabled={Boolean(examSlot)} {...invalid("type")}>
            {(Object.keys(ASSESSMENT_TYPE) as AssessmentType[]).map((key) => (
              <option key={key} value={key}>
                {ASSESSMENT_TYPE[key].label}
              </option>
            ))}
          </Select>
          {examSlot && <input type="hidden" name="type" value={defaults.type} />}
          <FieldError id="type-error" message={errors.type} />
        </div>
      </div>

      <div>
        <Label htmlFor="description">
          Petunjuk untuk siswa <span className="font-normal text-ink-muted">(opsional)</span>
        </Label>
        <Textarea id="description" name="description" rows={4} defaultValue={defaults.description} placeholder="Materi yang diujikan, boleh membuka catatan atau tidak, dan hal lain yang perlu siswa tahu." {...invalid("description")} />
        <FieldError id="description-error" message={errors.description} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="opensAt">Dibuka (WIB)</Label>
          <Input id="opensAt" name="opensAt" type="datetime-local" defaultValue={defaults.opensAt} readOnly={defaults.started || Boolean(examSlot)} {...invalid("opensAt")} />
          <FieldError id="opensAt-error" message={errors.opensAt} />
        </div>
        <div>
          <Label htmlFor="closesAt">Ditutup (WIB)</Label>
          <Input id="closesAt" name="closesAt" type="datetime-local" defaultValue={defaults.closesAt} readOnly={Boolean(examSlot)} {...invalid("closesAt")} />
          <FieldError id="closesAt-error" message={errors.closesAt} />
        </div>
        <div>
          <Label htmlFor="durationMinutes">Durasi mengerjakan (menit)</Label>
          <Input id="durationMinutes" name="durationMinutes" type="number" min={5} max={300} defaultValue={defaults.durationMinutes} {...invalid("durationMinutes")} />
          <FieldError id="durationMinutes-error" message={errors.durationMinutes} />
        </div>
        <div>
          <Label htmlFor="maxAttempts">Kesempatan mengerjakan</Label>
          <Select id="maxAttempts" name="maxAttempts" defaultValue={String(defaults.maxAttempts)} {...invalid("maxAttempts")}>
            <option value="1">1 kali</option>
            <option value="2">2 kali, nilai tertinggi dipakai</option>
            <option value="3">3 kali, nilai tertinggi dipakai</option>
          </Select>
          <FieldError id="maxAttempts-error" message={errors.maxAttempts} />
        </div>
      </div>
      <p className="-mt-3 text-xs text-ink-muted">Waktu siswa berhenti di durasi atau saat kuis ditutup, mana yang lebih dulu.</p>

      <fieldset>
        <legend className="mb-2 font-display text-sm font-semibold">Kapan siswa melihat nilai</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(RESULT_VISIBILITY) as ResultVisibility[]).map((key) => (
            <label key={key} className="flex cursor-pointer gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-line transition has-checked:bg-primary-50 has-checked:ring-primary-300 has-focus-visible:ring-2 has-focus-visible:ring-primary-400">
              <input type="radio" name="showResults" value={key} defaultChecked={defaults.showResults === key} className="mt-0.5 size-4 accent-primary-500" />
              <span>
                <span className="block font-display text-sm font-semibold">{RESULT_VISIBILITY[key].label}</span>
                <span className="block text-xs text-ink-muted">{RESULT_VISIBILITY[key].hint}</span>
              </span>
            </label>
          ))}
        </div>
        <FieldError id="showResults-error" message={errors.showResults} />
      </fieldset>

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex items-start gap-3 rounded-2xl bg-canvas p-3.5 text-sm">
          <input type="checkbox" name="shuffleQuestions" defaultChecked={defaults.shuffleQuestions} className="mt-0.5 size-4 accent-primary-500" />
          <span>
            <span className="block font-semibold">Acak urutan soal</span>
            <span className="text-ink-muted">Tiap siswa mendapat urutan berbeda.</span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-2xl bg-canvas p-3.5 text-sm">
          <input type="checkbox" name="shuffleOptions" defaultChecked={defaults.shuffleOptions} className="mt-0.5 size-4 accent-primary-500" />
          <span>
            <span className="block font-semibold">Acak pilihan jawaban</span>
            <span className="text-ink-muted">Berlaku untuk soal pilihan ganda.</span>
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button type="submit" disabled={pending}>
          <Save aria-hidden />
          {pending ? "Menyimpan..." : defaults.id ? "Simpan perubahan" : "Simpan dan pilih soal"}
        </Button>
        {!defaults.id && <p className="text-xs text-ink-muted">Kuis tersimpan sebagai draf sampai kamu terbitkan.</p>}
      </div>
    </form>
  );
}

export type ManagedQuestion = { id: string; questionId: string; type: QuestionType; prompt: string; points: number; topic: string | null };

export function QuestionManager({ assessmentId, items, editable }: { assessmentId: string; items: ManagedQuestion[]; editable: boolean }) {
  const [state, action, pending] = useActionState(updateAssessmentQuestions, undefined);
  const total = items.reduce((sum, item) => sum + item.points, 0);
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="assessmentId" value={assessmentId} />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <ol className="space-y-2">
        {items.map((item, index) => (
          <li key={item.id} className="flex gap-3 rounded-2xl bg-canvas p-3.5 sm:p-4">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white font-display text-sm font-bold">{index + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={item.type === "ESSAY" ? "peach" : "periwinkle"}>{QUESTION_TYPE[item.type].label}</Badge>
                {item.topic && <span className="text-xs text-ink-muted">{item.topic}</span>}
              </div>
              <p className="mt-1.5 text-sm whitespace-pre-line">{item.prompt}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
                  Poin
                  {editable ? (
                    <span className="w-20">
                      <input name={`points:${item.id}`} type="number" min={1} max={100} step={0.5} defaultValue={item.points} className={FIELD_COMPACT} aria-label={`Poin soal ${index + 1}`} />
                    </span>
                  ) : (
                    <span className="text-sm text-ink">{formatDecimal(item.points)}</span>
                  )}
                </label>
                {editable && (
                  <span className="ml-auto flex gap-1">
                    <Button type="submit" name="intent" value={`up:${item.id}`} variant="ghost" size="icon-sm" disabled={pending || index === 0} aria-label={`Naikkan soal ${index + 1}`}>
                      <ArrowUp aria-hidden />
                    </Button>
                    <Button type="submit" name="intent" value={`down:${item.id}`} variant="ghost" size="icon-sm" disabled={pending || index === items.length - 1} aria-label={`Turunkan soal ${index + 1}`}>
                      <ArrowDown aria-hidden />
                    </Button>
                    <Button type="submit" name="intent" value={`remove:${item.id}`} variant="ghost" size="icon-sm" disabled={pending} aria-label={`Keluarkan soal ${index + 1}`}>
                      <X aria-hidden />
                    </Button>
                  </span>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="text-sm text-ink-soft">
          {items.length} soal, total {formatDecimal(total)} poin. Nilai akhir dihitung ke skala 0 sampai 100.
        </p>
        {editable && (
          <Button type="submit" name="intent" value="save" variant="outline" size="sm" disabled={pending}>
            <Save aria-hidden />
            Simpan poin
          </Button>
        )}
      </div>
    </form>
  );
}

export type PickableQuestion = { id: string; type: QuestionType; prompt: string; topic: string | null; difficulty: Difficulty | null; points: number; author: string | null };

export function QuestionPicker({ assessmentId, questions }: { assessmentId: string; questions: PickableQuestion[] }) {
  const [state, action, pending] = useActionState(addQuestions, undefined);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  return (
    <form onSubmit={submitWith(action)} noValidate>
      <input type="hidden" name="assessmentId" value={assessmentId} />
      {state?.error && (
        <Alert kind="error" className="mb-4">
          {state.error}
        </Alert>
      )}
      <ul className="space-y-2">
        {questions.map((q) => (
          <li key={q.id}>
            <label className="flex cursor-pointer gap-3 rounded-2xl bg-white p-4 shadow-card ring-primary-300 transition has-checked:bg-primary-50 has-checked:ring-2 has-focus-visible:ring-2">
              <input type="checkbox" name="questionIds" value={q.id} checked={selected.has(q.id)} onChange={() => toggle(q.id)} className="mt-1 size-4 shrink-0 accent-primary-500" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={q.type === "ESSAY" ? "peach" : "periwinkle"}>{QUESTION_TYPE[q.type].label}</Badge>
                  {q.difficulty && <Badge tone={DIFFICULTY[q.difficulty].tone}>{DIFFICULTY[q.difficulty].label}</Badge>}
                  {q.topic && <span className="text-xs text-ink-muted">{q.topic}</span>}
                </span>
                <span className="mt-1.5 block text-sm whitespace-pre-line">{q.prompt}</span>
                <span className="mt-1 block text-xs text-ink-muted">
                  {formatDecimal(q.points)} poin{q.author && ` · dari ${q.author}`}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="sticky bottom-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ink p-3 pl-5 text-white shadow-pop">
        <p className="text-sm">{selected.size ? `${selected.size} soal dipilih` : "Pilih soal yang ingin dipakai"}</p>
        <Button type="submit" variant="lime" disabled={pending || selected.size === 0}>
          <Plus aria-hidden />
          {pending ? "Menambahkan..." : "Tambahkan ke kuis"}
        </Button>
      </div>
    </form>
  );
}

export function PublishAssessment({ assessmentId, ready }: { assessmentId: string; ready: boolean }) {
  const [state, action, pending] = useActionState(publishAssessment, undefined);
  return (
    <form onSubmit={submitWith(action)} className="space-y-3">
      <input type="hidden" name="assessmentId" value={assessmentId} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <Button type="submit" disabled={pending || !ready} className="w-full">
        <Send aria-hidden />
        {pending ? "Menerbitkan..." : "Terbitkan"}
      </Button>
    </form>
  );
}

export function ReleaseResults({ assessmentId }: { assessmentId: string }) {
  const [state, action, pending] = useActionState(releaseResults, undefined);
  return (
    <form onSubmit={submitWith(action)} className="space-y-3">
      <input type="hidden" name="assessmentId" value={assessmentId} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <ConfirmAction
        label="Rilis hasil"
        confirmLabel="Ya, rilis sekarang"
        question="Siswa langsung bisa melihat nilai, kunci jawaban, dan pembahasan. Rilis tidak bisa dibatalkan."
        icon={Megaphone}
        trigger="inverted"
        pending={pending}
      />
    </form>
  );
}

export function DeleteAssessment({ assessmentId }: { assessmentId: string }) {
  const [state, action, pending] = useActionState(deleteAssessment, undefined);
  return (
    <form onSubmit={submitWith(action)} className="space-y-2">
      <input type="hidden" name="assessmentId" value={assessmentId} />
      <ConfirmAction label="Hapus kuis" confirmLabel="Ya, hapus" question="Kuis dan daftar soalnya dihapus. Soal di bank soal tetap ada." icon={Trash2} danger pending={pending} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}

export type EssayItem = { questionId: string; number: number; prompt: string; guide: string | null; points: number; answer: string; score: number | null; feedback: string };

export function EssayGradingForm({ attemptId, items }: { attemptId: string; items: EssayItem[] }) {
  const [state, action, pending] = useActionState(gradeEssays, undefined);
  const errors = state?.errors ?? {};
  return (
    <form onSubmit={submitWith(action)} className="space-y-5" noValidate>
      <input type="hidden" name="attemptId" value={attemptId} />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {items.map((item) => (
        <div key={item.questionId} className="rounded-2xl bg-canvas p-4 sm:p-5">
          <p className="font-display text-xs font-bold text-primary-600">Soal {item.number}</p>
          <p className="mt-1 text-sm font-semibold whitespace-pre-line">{item.prompt}</p>
          <div className="mt-3 rounded-2xl bg-white p-4 text-sm leading-relaxed whitespace-pre-line">{item.answer}</div>
          {item.guide && (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer font-semibold text-primary-700">Pedoman koreksi</summary>
              <p className="mt-1 whitespace-pre-line text-ink-soft">{item.guide}</p>
            </details>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
            <div>
              <Label htmlFor={`score-${item.questionId}`}>Nilai (maks {formatDecimal(item.points)})</Label>
              <Input
                id={`score-${item.questionId}`}
                name={`score:${item.questionId}`}
                type="number"
                min={0}
                max={item.points}
                step={0.5}
                defaultValue={item.score ?? ""}
                aria-invalid={errors[item.questionId] ? true : undefined}
                aria-describedby={`score-${item.questionId}-error`}
              />
              <FieldError id={`score-${item.questionId}-error`} message={errors[item.questionId]} />
            </div>
            <div>
              <Label htmlFor={`feedback-${item.questionId}`}>
                Komentar <span className="font-normal text-ink-muted">(opsional)</span>
              </Label>
              <Input id={`feedback-${item.questionId}`} name={`feedback:${item.questionId}`} defaultValue={item.feedback} />
            </div>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          <Save aria-hidden />
          {pending ? "Menyimpan..." : "Simpan nilai uraian"}
        </Button>
        <p className="text-xs text-ink-muted">Setiap pemberian dan perubahan nilai tercatat di audit log sekolah.</p>
      </div>
    </form>
  );
}
