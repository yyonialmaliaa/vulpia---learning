"use client";

import { Check, RotateCcw, Send, Upload } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { saveTeachingModule } from "@/app/(app)/guru/kelas/modul-actions";
import { FilePicker, type UploadRules } from "@/components/courses/file-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { acknowledgeNote, createEvaluationNote, type NoteState } from "@/lib/evaluation-actions";
import { submitWith } from "@/lib/form-submit";
import { NOTE_CATEGORIES } from "@/lib/labels";
import { reviewModule } from "@/lib/review-actions";

export function ModuleForm({
  courseId,
  rules,
  defaults,
}: {
  courseId: string;
  rules: UploadRules;
  defaults: { id?: string; title: string; description: string; files: { id: string; name: string; size: number }[] };
}) {
  const [state, action, pending] = useActionState(saveTeachingModule, undefined);
  const errors = state?.errors ?? {};
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="courseId" value={courseId} />
      {defaults.id && <input type="hidden" name="moduleId" value={defaults.id} />}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor="title">Judul modul</Label>
        <Input id="title" name="title" defaultValue={defaults.title} aria-invalid={errors.title ? true : undefined} aria-describedby="title-error" />
        <FieldError id="title-error" message={errors.title} />
      </div>
      <div>
        <Label htmlFor="description">
          Ringkasan <span className="font-normal text-ink-muted">(opsional)</span>
        </Label>
        <Textarea id="description" name="description" rows={3} defaultValue={defaults.description} placeholder="Tujuan pembelajaran, alokasi waktu, dan asesmen yang dipakai." />
        <FieldError id="description-error" message={errors.description} />
      </div>
      <FilePicker rules={rules} existing={defaults.files} error={errors.files} label="Lampirkan file modul ajar" />
      <Button type="submit" disabled={pending}>
        <Upload aria-hidden />
        {pending ? "Mengirim..." : defaults.id ? "Kirim revisi" : "Kirim untuk direview"}
      </Button>
    </form>
  );
}

export function ReviewModuleForm({ moduleId, as, returnTo }: { moduleId: string; as: "KURIKULUM" | "KEPALA_SEKOLAH"; returnTo: string }) {
  const [state, action, pending] = useActionState(reviewModule, undefined);
  return (
    <form onSubmit={submitWith(action)} className="space-y-3" noValidate>
      <input type="hidden" name="moduleId" value={moduleId} />
      <input type="hidden" name="as" value={as} />
      <input type="hidden" name="returnTo" value={returnTo} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor={`note-${moduleId}`}>
          Catatan review <span className="font-normal text-ink-muted">(wajib kalau minta revisi)</span>
        </Label>
        <Textarea id={`note-${moduleId}`} name="note" rows={3} aria-invalid={state?.noteError ? true : undefined} aria-describedby={`note-${moduleId}-error`} />
        <FieldError id={`note-${moduleId}-error`} message={state?.noteError} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="approve" variant="lime" size="sm" disabled={pending}>
          <Check aria-hidden />
          Setujui
        </Button>
        <Button type="submit" name="decision" value="revise" variant="outline" size="sm" disabled={pending}>
          <RotateCcw aria-hidden />
          Minta revisi
        </Button>
      </div>
    </form>
  );
}

export function EvaluationNoteForm({
  as,
  teachers,
  courses,
  defaults,
}: {
  as: "KURIKULUM" | "KEPALA_SEKOLAH";
  teachers: { id: string; name: string }[];
  courses: { id: string; teacherId: string; label: string }[];
  defaults: { teacherId: string; courseId: string };
}) {
  const [round, setRound] = useState(0);
  const [state, action, pending] = useActionState(async (prev: NoteState, formData: FormData) => {
    const result = await createEvaluationNote(prev, formData);
    if (result?.message) setRound((r) => r + 1);
    return result;
  }, undefined);
  const [teacherId, setTeacherId] = useState(defaults.teacherId);
  const errors = state?.errors ?? {};
  const own = courses.filter((c) => c.teacherId === teacherId);
  return (
    <form key={round} onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="as" value={as} />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {teachers.length > 1 ? (
        <div>
          <Label htmlFor="teacherId">Guru</Label>
          <Select id="teacherId" name="teacherId" value={teacherId} onChange={(e) => setTeacherId(e.target.value)} aria-invalid={errors.teacherId ? true : undefined} aria-describedby="teacherId-error">
            <option value="">Pilih guru</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
          <FieldError id="teacherId-error" message={errors.teacherId} />
        </div>
      ) : (
        <input type="hidden" name="teacherId" value={teacherId} />
      )}
      <div>
        <Label htmlFor="courseId">
          Kelas <span className="font-normal text-ink-muted">(opsional)</span>
        </Label>
        <Select id="courseId" name="courseId" defaultValue={defaults.courseId} aria-invalid={errors.courseId ? true : undefined} aria-describedby="courseId-error">
          <option value="">Umum, bukan kelas tertentu</option>
          {own.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </Select>
        <FieldError id="courseId-error" message={errors.courseId} />
      </div>
      <div>
        <Label htmlFor="category">Kategori</Label>
        <Select id="category" name="category" defaultValue="" aria-invalid={errors.category ? true : undefined} aria-describedby="category-error">
          <option value="">Pilih kategori</option>
          {NOTE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <FieldError id="category-error" message={errors.category} />
      </div>
      <div>
        <Label htmlFor="content">Catatan</Label>
        <Textarea id="content" name="content" rows={4} aria-invalid={errors.content ? true : undefined} aria-describedby="content-error" />
        <FieldError id="content-error" message={errors.content} />
      </div>
      <Button type="submit" disabled={pending}>
        <Send aria-hidden />
        {pending ? "Mengirim..." : "Kirim catatan"}
      </Button>
    </form>
  );
}

export function AcknowledgeNote({ noteId }: { noteId: string }) {
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" size="sm" disabled={pending} onClick={() => start(() => acknowledgeNote(noteId))}>
      <Check aria-hidden />
      {pending ? "Menyimpan..." : "Tandai sudah dibaca"}
    </Button>
  );
}
