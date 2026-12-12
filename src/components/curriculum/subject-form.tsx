"use client";

import { useActionState } from "react";
import { createSubject, updateSubject } from "@/app/(app)/kurikulum/mapel/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";
import { SUBJECT_GROUP } from "@/lib/labels";

export type SubjectDefaults = { code: string; name: string; group: string; description: string; isActive: boolean };

export function SubjectForm({ subjectId, defaults }: { subjectId?: string; defaults: SubjectDefaults }) {
  const [state, action, pending] = useActionState(subjectId ? updateSubject : createSubject, undefined);
  const errors = state?.errors ?? {};
  const invalid = (field: keyof typeof errors) => ({ "aria-invalid": errors[field] ? true : undefined, "aria-describedby": `${field}-error` });

  return (
    <form onSubmit={submitWith(action)} className="@container space-y-5" noValidate>
      {subjectId && <input type="hidden" name="id" value={subjectId} />}
      {state?.message && <Alert kind={state.saved ? "success" : "error"}>{state.message}</Alert>}

      <div className="grid gap-5 @md:grid-cols-[10rem_minmax(0,1fr)]">
        <div>
          <Label htmlFor="code">Kode</Label>
          <Input id="code" name="code" defaultValue={defaults.code} placeholder="PWEB" className="" {...invalid("code")} />
          <FieldError id="code-error" message={errors.code} />
        </div>
        <div>
          <Label htmlFor="name">Nama mapel</Label>
          <Input id="name" name="name" defaultValue={defaults.name} placeholder="Pemrograman Web" {...invalid("name")} />
          <FieldError id="name-error" message={errors.name} />
        </div>
      </div>

      <div>
        <Label htmlFor="group">Kelompok</Label>
        <Select id="group" name="group" defaultValue={defaults.group} {...invalid("group")}>
          {Object.entries(SUBJECT_GROUP).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <FieldError id="group-error" message={errors.group} />
      </div>

      <div>
        <Label htmlFor="description">
          Deskripsi <span className="font-normal text-ink-muted">(opsional)</span>
        </Label>
        <Textarea id="description" name="description" defaultValue={defaults.description} rows={3} {...invalid("description")} />
        <FieldError id="description-error" message={errors.description} />
      </div>

      <label className="flex items-start gap-3 rounded-2xl bg-canvas p-3.5 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={defaults.isActive} className="mt-0.5 size-4 accent-primary-500" />
        <span>
          <span className="block font-semibold">Mapel aktif</span>
          <span className="text-ink-muted">Mapel nonaktif tidak bisa dipilih untuk penugasan baru. Kelas yang sudah berjalan tidak terpengaruh.</span>
        </span>
      </label>

      <div className="border-t border-line pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan..." : subjectId ? "Simpan perubahan" : "Tambah mapel"}
        </Button>
      </div>
    </form>
  );
}
