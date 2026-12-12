"use client";

import { Copy, Plus, Save, Trash2, X } from "lucide-react";
import { useActionState, useState } from "react";
import { deleteQuestion, duplicateQuestion, saveQuestion } from "@/app/(app)/guru/ujian/bank/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import type { Difficulty, QuestionType } from "@/generated/prisma/enums";
import { DIFFICULTY, MAX_OPTIONS, QUESTION_TYPE, TRUE_FALSE_OPTIONS } from "@/lib/assessments";
import { submitWith } from "@/lib/form-submit";
import { cn } from "@/lib/utils";

export type QuestionDefaults = {
  id?: string;
  subjectId: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
  topic: string;
  difficulty: Difficulty | "";
  gradeLevel: string;
  defaultPoints: number;
  isShared: boolean;
};

const LETTERS = "ABCDEF";

export function QuestionForm({
  defaults,
  subjects,
  assessmentId,
}: {
  defaults: QuestionDefaults;
  subjects: { id: string; name: string }[];
  assessmentId?: string;
}) {
  const [state, action, pending] = useActionState(saveQuestion, undefined);
  const errors = state?.errors ?? {};
  const invalid = (field: keyof typeof errors) => ({ "aria-invalid": errors[field] ? true : undefined, "aria-describedby": `${field}-error` });
  const [type, setType] = useState<QuestionType>(defaults.type);
  const [options, setOptions] = useState(() => (defaults.options.length >= 2 ? defaults.options : ["", "", "", ""]));
  const [correct, setCorrect] = useState(defaults.correct);
  const [tfCorrect, setTfCorrect] = useState(defaults.type === "TRUE_FALSE" ? defaults.correct : 0);

  function removeOption(index: number) {
    setOptions((list) => list.filter((_, i) => i !== index));
    setCorrect((c) => (c === index ? -1 : c > index ? c - 1 : c));
  }

  return (
    <form onSubmit={submitWith(action)} className="space-y-6" noValidate>
      {defaults.id && <input type="hidden" name="questionId" value={defaults.id} />}
      {assessmentId && <input type="hidden" name="assessmentId" value={assessmentId} />}
      {state?.error && <Alert kind="error">{state.error}</Alert>}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="subjectId">Mata pelajaran</Label>
          <Select id="subjectId" name="subjectId" defaultValue={defaults.subjectId} disabled={Boolean(assessmentId)} {...invalid("subjectId")}>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          {assessmentId && <input type="hidden" name="subjectId" value={defaults.subjectId} />}
          <FieldError id="subjectId-error" message={errors.subjectId} />
        </div>
        <div>
          <Label htmlFor="topic">
            Topik <span className="font-normal text-ink-muted">(opsional)</span>
          </Label>
          <Input id="topic" name="topic" defaultValue={defaults.topic} placeholder="Misalnya Struktur HTML" {...invalid("topic")} />
          <FieldError id="topic-error" message={errors.topic} />
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 font-display text-sm font-semibold">Jenis soal</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(QUESTION_TYPE) as QuestionType[]).map((key) => (
            <label key={key} className="flex cursor-pointer gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-line transition has-checked:bg-primary-50 has-checked:ring-primary-300 has-focus-visible:ring-2 has-focus-visible:ring-primary-400">
              <input type="radio" name="type" value={key} checked={type === key} onChange={() => setType(key)} className="mt-0.5 size-4 accent-primary-500" />
              <span>
                <span className="block font-display text-sm font-semibold">{QUESTION_TYPE[key].label}</span>
                <span className="block text-xs text-ink-muted">{QUESTION_TYPE[key].hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <Label htmlFor="prompt">Pertanyaan</Label>
        <Textarea id="prompt" name="prompt" rows={5} defaultValue={defaults.prompt} placeholder="Tulis pertanyaan selengkap yang dibutuhkan siswa." {...invalid("prompt")} />
        <FieldError id="prompt-error" message={errors.prompt} />
      </div>

      {type === "MULTIPLE_CHOICE" && (
        <fieldset className="rounded-2xl bg-canvas p-4 sm:p-5" aria-describedby="options-error">
          <legend className="sr-only">Pilihan jawaban</legend>
          <p className="font-display text-sm font-semibold">Pilihan jawaban</p>
          <p className="mb-3 text-xs text-ink-muted">Pilih bulatan di samping jawaban yang benar. Baris kosong diabaikan.</p>
          <ol className="space-y-2">
            {options.map((text, i) => (
              <li key={i} className="flex items-center gap-2">
                <label className="flex shrink-0 cursor-pointer items-center gap-2">
                  <input type="radio" name="correct" value={i} checked={correct === i} onChange={() => setCorrect(i)} className="size-4 accent-secondary-600" />
                  <span className={cn("grid size-8 place-items-center rounded-full font-display text-sm font-bold", correct === i ? "bg-secondary-300 text-secondary-950" : "bg-white text-ink-soft")}>
                    {LETTERS[i]}
                    <span className="sr-only">{correct === i ? ", jawaban benar" : ", tandai sebagai jawaban benar"}</span>
                  </span>
                </label>
                <div className="min-w-0 flex-1">
                  <Input
                    name="options"
                    aria-label={`Pilihan ${LETTERS[i]}`}
                    value={text}
                    onChange={(e) => setOptions((list) => list.map((v, j) => (j === i ? e.target.value : v)))}
                  />
                </div>
                <Button variant="ghost" size="icon-sm" onClick={() => removeOption(i)} disabled={options.length <= 2} aria-label={`Hapus pilihan ${LETTERS[i]}`}>
                  <X aria-hidden />
                </Button>
              </li>
            ))}
          </ol>
          {options.length < MAX_OPTIONS && (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setOptions((list) => [...list, ""])}>
              <Plus aria-hidden />
              Tambah pilihan
            </Button>
          )}
          <FieldError id="options-error" message={errors.options} />
        </fieldset>
      )}

      {type === "TRUE_FALSE" && (
        <fieldset aria-describedby="options-error">
          <legend className="mb-2 font-display text-sm font-semibold">Kunci jawaban</legend>
          <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
            {TRUE_FALSE_OPTIONS.map((label, i) => (
              <label key={label} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-line transition has-checked:bg-secondary-100 has-checked:ring-secondary-400">
                <input type="radio" name="correct" value={i} checked={tfCorrect === i} onChange={() => setTfCorrect(i)} className="size-4 accent-secondary-600" />
                <span className="font-display text-sm font-semibold">{label}</span>
              </label>
            ))}
          </div>
          <FieldError id="options-error" message={errors.options} />
        </fieldset>
      )}

      <div>
        <Label htmlFor="explanation">
          {type === "ESSAY" ? "Pedoman koreksi" : "Pembahasan"} <span className="font-normal text-ink-muted">(opsional)</span>
        </Label>
        <Textarea
          id="explanation"
          name="explanation"
          rows={4}
          defaultValue={defaults.explanation}
          placeholder={type === "ESSAY" ? "Poin-poin jawaban yang diharapkan. Tampil ke siswa setelah hasil dibuka." : "Kenapa jawabannya begitu. Tampil ke siswa setelah hasil dibuka."}
          {...invalid("explanation")}
        />
        <FieldError id="explanation-error" message={errors.explanation} />
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div>
          <Label htmlFor="difficulty">Tingkat kesulitan</Label>
          <Select id="difficulty" name="difficulty" defaultValue={defaults.difficulty} {...invalid("difficulty")}>
            <option value="">Tidak diisi</option>
            {(Object.keys(DIFFICULTY) as Difficulty[]).map((key) => (
              <option key={key} value={key}>
                {DIFFICULTY[key].label}
              </option>
            ))}
          </Select>
          <FieldError id="difficulty-error" message={errors.difficulty} />
        </div>
        <div>
          <Label htmlFor="gradeLevel">Kelas</Label>
          <Select id="gradeLevel" name="gradeLevel" defaultValue={defaults.gradeLevel} {...invalid("gradeLevel")}>
            <option value="">Semua kelas</option>
            <option value="10">X</option>
            <option value="11">XI</option>
            <option value="12">XII</option>
          </Select>
          <FieldError id="gradeLevel-error" message={errors.gradeLevel} />
        </div>
        <div>
          <Label htmlFor="defaultPoints">Poin bawaan</Label>
          <Input id="defaultPoints" name="defaultPoints" type="number" min={1} max={100} defaultValue={defaults.defaultPoints} {...invalid("defaultPoints")} />
          <FieldError id="defaultPoints-error" message={errors.defaultPoints} />
        </div>
      </div>

      <label className="flex items-start gap-3 rounded-2xl bg-canvas p-3.5 text-sm">
        <input type="checkbox" name="isShared" defaultChecked={defaults.isShared} className="mt-0.5 size-4 accent-primary-500" />
        <span>
          <span className="block font-semibold">Bagikan ke guru lain</span>
          <span className="text-ink-muted">Guru lain di mapel ini bisa memakai soal ini di kuis mereka, tapi tidak bisa mengubahnya.</span>
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button type="submit" disabled={pending}>
          <Save aria-hidden />
          {pending ? "Menyimpan..." : assessmentId ? "Simpan dan tambahkan ke kuis" : "Simpan soal"}
        </Button>
      </div>
    </form>
  );
}

export function DuplicateQuestion({ questionId, variant = "outline" }: { questionId: string; variant?: "outline" | "primary" }) {
  const [state, action, pending] = useActionState(duplicateQuestion, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="questionId" value={questionId} />
      <Button type="submit" variant={variant} disabled={pending}>
        <Copy aria-hidden />
        {pending ? "Menyalin..." : "Duplikat jadi soal saya"}
      </Button>
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}

export function DeleteQuestion({ questionId }: { questionId: string }) {
  const [state, action, pending] = useActionState(deleteQuestion, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="questionId" value={questionId} />
      <ConfirmAction label="Hapus soal" confirmLabel="Ya, hapus soal" question="Soal dihapus dari bank soal dan tidak bisa dikembalikan." icon={Trash2} danger pending={pending} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}
