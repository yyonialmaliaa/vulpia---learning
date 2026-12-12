"use client";

import { RotateCcw, Send, Trash2 } from "lucide-react";
import { useActionState } from "react";
import { deleteAssignment, gradeSubmission, saveAssignment } from "@/app/(app)/guru/tugas/actions";
import { FilePicker, type UploadRules } from "@/components/courses/file-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import type { SubmissionType } from "@/generated/prisma/enums";
import { SUBMISSION_TYPE } from "@/lib/assignments";
import { submitWith } from "@/lib/form-submit";

export type AssignmentDefaults = {
  id?: string;
  sectionId: string;
  title: string;
  instructions: string;
  submissionType: SubmissionType;
  dueAt: string;
  allowLateSubmission: boolean;
  published: boolean;
  files: { id: string; name: string; size: number }[];
};

export function AssignmentForm({
  courseId,
  sections,
  defaults,
  uploadRules,
}: {
  courseId: string;
  sections: { id: string; title: string }[];
  defaults: AssignmentDefaults;
  uploadRules: UploadRules;
}) {
  const [state, action, pending] = useActionState(saveAssignment, undefined);
  const errors = state?.errors ?? {};
  const invalid = (field: keyof typeof errors) => ({ "aria-invalid": errors[field] ? true : undefined, "aria-describedby": `${field}-error` });

  return (
    <form onSubmit={submitWith(action)} className="space-y-6" noValidate>
      <input type="hidden" name="courseId" value={courseId} />
      {defaults.id && <input type="hidden" name="assignmentId" value={defaults.id} />}
      {state?.error && <Alert kind="error">{state.error}</Alert>}

      <div>
        <Label htmlFor="title">Judul tugas</Label>
        <Input id="title" name="title" defaultValue={defaults.title} {...invalid("title")} />
        <FieldError id="title-error" message={errors.title} />
      </div>
      <div>
        <Label htmlFor="instructions">Petunjuk pengerjaan</Label>
        <Textarea
          id="instructions"
          name="instructions"
          rows={8}
          defaultValue={defaults.instructions}
          placeholder="Jelaskan apa yang dikerjakan, format hasil, dan kriteria penilaiannya."
          {...invalid("instructions")}
        />
        <FieldError id="instructions-error" message={errors.instructions} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="dueAt">Tenggat (WIB)</Label>
          <Input id="dueAt" name="dueAt" type="datetime-local" defaultValue={defaults.dueAt} {...invalid("dueAt")} />
          <FieldError id="dueAt-error" message={errors.dueAt} />
        </div>
        <div>
          <Label htmlFor="sectionId">Bab</Label>
          <Select id="sectionId" name="sectionId" defaultValue={defaults.sectionId} {...invalid("sectionId")}>
            <option value="">Tanpa bab</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </Select>
          <FieldError id="sectionId-error" message={errors.sectionId} />
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 font-display text-sm font-semibold">Cara pengumpulan</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(SUBMISSION_TYPE) as SubmissionType[]).map((key) => (
            <label key={key} className="flex cursor-pointer gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-line transition has-checked:bg-primary-50 has-checked:ring-primary-300 has-focus-visible:ring-2 has-focus-visible:ring-primary-400">
              <input type="radio" name="submissionType" value={key} defaultChecked={defaults.submissionType === key} className="mt-0.5 size-4 accent-primary-500" />
              <span>
                <span className="block font-display text-sm font-semibold">{SUBMISSION_TYPE[key].label}</span>
                <span className="block text-xs text-ink-muted">{SUBMISSION_TYPE[key].hint}</span>
              </span>
            </label>
          ))}
        </div>
        <FieldError id="submissionType-error" message={errors.submissionType} />
      </fieldset>

      <label className="flex items-start gap-3 rounded-2xl bg-canvas p-3.5 text-sm">
        <input type="checkbox" name="allowLateSubmission" defaultChecked={defaults.allowLateSubmission} className="mt-0.5 size-4 accent-primary-500" />
        <span>
          <span className="block font-semibold">Terima pengumpulan terlambat</span>
          <span className="text-ink-muted">Siswa tetap bisa mengumpulkan setelah tenggat, dengan tanda terlambat.</span>
        </span>
      </label>

      <fieldset className="rounded-2xl bg-canvas p-4 sm:p-5">
        <legend className="sr-only">Lampiran</legend>
        <p className="mb-3 font-display text-sm font-semibold">
          Lampiran <span className="font-normal text-ink-muted">(opsional)</span>
        </p>
        <FilePicker rules={uploadRules} existing={defaults.files} error={errors.files} label="Lampirkan contoh, lembar kerja, atau rubrik" />
      </fieldset>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button type="submit" name="intent" value="publish" disabled={pending}>
          <Send aria-hidden />
          {pending ? "Menyimpan..." : defaults.published ? "Simpan perubahan" : "Terbitkan tugas"}
        </Button>
        {!defaults.published && (
          <Button type="submit" name="intent" value="draft" variant="outline" disabled={pending}>
            Simpan draf
          </Button>
        )}
        <p className="text-xs text-ink-muted">Siswa mendapat notifikasi saat tugas pertama kali terbit.</p>
      </div>
    </form>
  );
}

export function DeleteAssignment({ assignmentId, title }: { assignmentId: string; title: string }) {
  const [state, action, pending] = useActionState(deleteAssignment, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <ConfirmAction label="Hapus tugas" confirmLabel="Ya, hapus" question={`Tugas "${title}" dihapus permanen.`} icon={Trash2} danger trigger="ghost" pending={pending} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}

export function GradeForm({ submissionId, score, feedback, graded }: { submissionId: string; score: number | null; feedback: string; graded: boolean }) {
  const [state, action, pending] = useActionState(gradeSubmission, undefined);
  const errors = state?.errors ?? {};
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="submissionId" value={submissionId} />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor="score">Nilai (0 sampai 100)</Label>
        <Input
          id="score"
          name="score"
          type="number"
          min={0}
          max={100}
          step={0.5}
          defaultValue={score ?? ""}
          aria-invalid={errors.score ? true : undefined}
          aria-describedby="score-error"
        />
        <FieldError id="score-error" message={errors.score} />
      </div>
      <div>
        <Label htmlFor="feedback">Komentar untuk siswa</Label>
        <Textarea id="feedback" name="feedback" rows={5} defaultValue={feedback} placeholder="Apa yang sudah bagus dan apa yang bisa ditingkatkan?" aria-invalid={errors.feedback ? true : undefined} aria-describedby="feedback-error" />
        <FieldError id="feedback-error" message={errors.feedback} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="intent" value="grade" disabled={pending}>
          {pending ? "Menyimpan..." : graded ? "Perbarui nilai" : "Simpan nilai"}
        </Button>
        <Button type="submit" name="intent" value="revision" variant="outline" disabled={pending}>
          <RotateCcw aria-hidden />
          Minta revisi
        </Button>
      </div>
      <p className="text-xs text-ink-muted">Setiap pemberian dan perubahan nilai tercatat di audit log sekolah.</p>
    </form>
  );
}
