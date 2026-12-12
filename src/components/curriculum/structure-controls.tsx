"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { addStructureItem, removeStructureItem, updateStructureItem, type StructureState } from "@/app/(app)/kurikulum/struktur/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";

function NumberFields({ prefix, state, weeklyHours, passingScore }: { prefix: string; state: StructureState; weeklyHours: number; passingScore: number }) {
  const errors = state?.errors ?? {};
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <Label htmlFor={`${prefix}-jp`}>JP per pekan</Label>
        <Input id={`${prefix}-jp`} name="weeklyHours" type="number" min={1} max={12} defaultValue={weeklyHours} aria-invalid={errors.weeklyHours ? true : undefined} aria-describedby={`${prefix}-jp-error`} />
        <FieldError id={`${prefix}-jp-error`} message={errors.weeklyHours} />
      </div>
      <div>
        <Label htmlFor={`${prefix}-kktp`}>KKTP</Label>
        <Input id={`${prefix}-kktp`} name="passingScore" type="number" min={50} max={100} defaultValue={passingScore} aria-invalid={errors.passingScore ? true : undefined} aria-describedby={`${prefix}-kktp-error`} />
        <FieldError id={`${prefix}-kktp-error`} message={errors.passingScore} />
      </div>
    </div>
  );
}

export function StructureItemActions({ id, name, weeklyHours, passingScore }: { id: string; name: string; weeklyHours: number; passingScore: number }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (prev: StructureState, formData: FormData) => {
    const result = await updateStructureItem(prev, formData);
    if (result?.message) setEditing(false);
    return result;
  }, undefined);
  const [removeState, removeAction, removing] = useActionState(removeStructureItem, undefined);

  if (editing) {
    return (
      <form onSubmit={submitWith(action)} className="mt-3 w-full space-y-3 rounded-2xl bg-canvas p-3.5" noValidate>
        <input type="hidden" name="id" value={id} />
        <NumberFields prefix={id} state={state} weeklyHours={weeklyHours} passingScore={passingScore} />
        <p className="text-xs text-ink-muted">Perubahan KKTP ikut berlaku untuk kelas di semester aktif dan yang direncanakan.</p>
        {state?.error && <Alert kind="error">{state.error}</Alert>}
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "Menyimpan..." : "Simpan"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
            Batal
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex shrink-0 flex-wrap items-start gap-2">
      <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
        <Pencil aria-hidden />
        Ubah
        <span className="sr-only"> {name}</span>
      </Button>
      <form action={removeAction}>
        <input type="hidden" name="id" value={id} />
        <ConfirmAction
          label="Hapus"
          confirmLabel="Ya, hapus"
          question={`${name} tidak lagi wajib di struktur ini. Kelas yang sudah ada tidak ikut terhapus.`}
          icon={Trash2}
          danger
          pending={removing}
        />
        {removeState?.error && <Alert kind="error">{removeState.error}</Alert>}
      </form>
      {state?.message && <span className="sr-only">{state.message}</span>}
    </div>
  );
}

export function AddStructureItem({
  curriculumId,
  gradeLevel,
  majors,
  subjects,
}: {
  curriculumId: string;
  gradeLevel: number;
  majors: { id: string; label: string }[];
  subjects: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState(addStructureItem, undefined);
  const errors = state?.errors ?? {};

  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="curriculumId" value={curriculumId} />
      <input type="hidden" name="gradeLevel" value={gradeLevel} />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor="subjectId">Mapel</Label>
        <Select id="subjectId" name="subjectId" aria-invalid={errors.subjectId ? true : undefined} aria-describedby="subjectId-error">
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </Select>
        <FieldError id="subjectId-error" message={errors.subjectId} />
      </div>
      <div>
        <Label htmlFor="majorId">Berlaku untuk</Label>
        <Select id="majorId" name="majorId">
          <option value="">Semua jurusan</option>
          {majors.map((m) => (
            <option key={m.id} value={m.id}>
              Jurusan {m.label}
            </option>
          ))}
        </Select>
      </div>
      <NumberFields prefix="baru" state={state} weeklyHours={2} passingScore={75} />
      <Button type="submit" disabled={pending || subjects.length === 0} className="w-full">
        <Plus aria-hidden />
        {pending ? "Menambahkan..." : "Tambah ke struktur"}
      </Button>
    </form>
  );
}
