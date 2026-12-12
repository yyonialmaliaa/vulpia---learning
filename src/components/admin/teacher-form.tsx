"use client";

import { useActionState } from "react";
import { updateTeacherProfile } from "@/app/(app)/admin/guru/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";

const EMPLOYMENT = ["PNS", "PPPK", "GTY", "GTT", "Honorer"];

export function TeacherProfileForm({ teacherId, defaults }: { teacherId: string; defaults: { nuptk: string; position: string; employmentStatus: string } }) {
  const [state, action, pending] = useActionState(updateTeacherProfile, undefined);
  const errors = state?.errors ?? {};

  return (
    <form onSubmit={submitWith(action)} className="@container space-y-5" noValidate>
      <input type="hidden" name="id" value={teacherId} />
      {state?.message && <Alert kind={state.saved ? "success" : "error"}>{state.message}</Alert>}
      <div>
        <Label htmlFor="position">Jabatan</Label>
        <Input id="position" name="position" defaultValue={defaults.position} placeholder="Guru Produktif PPLG" aria-invalid={errors.position ? true : undefined} aria-describedby="position-error" />
        <FieldError id="position-error" message={errors.position} />
      </div>
      <div className="grid gap-5 @md:grid-cols-2">
        <div>
          <Label htmlFor="employmentStatus">Status kepegawaian</Label>
          <Input
            id="employmentStatus"
            name="employmentStatus"
            list="employment-options"
            defaultValue={defaults.employmentStatus}
            aria-invalid={errors.employmentStatus ? true : undefined}
            aria-describedby="employmentStatus-error"
          />
          <datalist id="employment-options">
            {EMPLOYMENT.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
          <FieldError id="employmentStatus-error" message={errors.employmentStatus} />
        </div>
        <div>
          <Label htmlFor="nuptk">NUPTK</Label>
          <Input id="nuptk" name="nuptk" defaultValue={defaults.nuptk} inputMode="numeric" aria-invalid={errors.nuptk ? true : undefined} aria-describedby="nuptk-error" />
          <FieldError id="nuptk-error" message={errors.nuptk} />
        </div>
      </div>
      <div className="border-t border-line pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan..." : "Simpan data guru"}
        </Button>
      </div>
    </form>
  );
}
