"use client";

import { useActionState, useState } from "react";
import { createAcademicYear } from "@/app/(app)/admin/tahun-ajaran/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";

export type YearDefaults = { name: string; curriculumId: string; ganjilStart: string; ganjilEnd: string; genapStart: string; genapEnd: string };

export function YearForm({ defaults, curricula }: { defaults: YearDefaults; curricula: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createAcademicYear, undefined);
  const [curriculumId, setCurriculumId] = useState(defaults.curriculumId || "baru");
  const errors = state?.errors ?? {};

  const dateField = (name: keyof YearDefaults, label: string) => (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type="date"
        defaultValue={defaults[name]}
        aria-invalid={errors[name as keyof typeof errors] ? true : undefined}
        aria-describedby={`${name}-error`}
      />
      <FieldError id={`${name}-error`} message={errors[name as keyof typeof errors]} />
    </div>
  );

  return (
    <form onSubmit={submitWith(action)} className="space-y-6" noValidate>
      {state?.message && <Alert kind="error">{state.message}</Alert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="name">Nama tahun ajaran</Label>
          <Input id="name" name="name" defaultValue={defaults.name} placeholder="2027/2028" aria-invalid={errors.name ? true : undefined} aria-describedby="name-error" />
          <FieldError id="name-error" message={errors.name} />
        </div>
        <div>
          <Label htmlFor="curriculumId">Kurikulum</Label>
          <Select
            id="curriculumId"
            name="curriculumId"
            value={curriculumId}
            onChange={(e) => setCurriculumId(e.target.value)}
            aria-invalid={errors.curriculumId ? true : undefined}
            aria-describedby="curriculumId-error"
          >
            {curricula.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="baru">Kurikulum baru...</option>
          </Select>
          {curriculumId === "baru" && (
            <Input name="curriculumName" defaultValue={curricula.length ? "" : "Kurikulum Merdeka"} placeholder="Nama kurikulum" aria-label="Nama kurikulum baru" className="mt-2" />
          )}
          <FieldError id="curriculumId-error" message={errors.curriculumId} />
        </div>
      </div>

      <fieldset className="rounded-2xl bg-canvas p-4 sm:p-5">
        <legend className="sr-only">Semester ganjil</legend>
        <p className="mb-3 font-display text-sm font-bold">Semester Ganjil</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {dateField("ganjilStart", "Mulai")}
          {dateField("ganjilEnd", "Selesai")}
        </div>
      </fieldset>
      <fieldset className="rounded-2xl bg-canvas p-4 sm:p-5">
        <legend className="sr-only">Semester genap</legend>
        <p className="mb-3 font-display text-sm font-bold">Semester Genap</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {dateField("genapStart", "Mulai")}
          {dateField("genapEnd", "Selesai")}
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Membuka..." : "Buka tahun ajaran"}
        </Button>
        <p className="text-xs text-ink-muted">Bobot nilai disalin dari tahun ajaran sebelumnya.</p>
      </div>
    </form>
  );
}
