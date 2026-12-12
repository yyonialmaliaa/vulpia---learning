"use client";

import { useActionState } from "react";
import { updateStudentProfile, updateStudentStatus } from "@/app/(app)/admin/siswa/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";
import { STUDENT_STATUS } from "@/lib/labels";

export type StudentProfileDefaults = {
  nisn: string;
  birthPlace: string;
  birthDate: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  entryYear: string;
};

export function StudentProfileForm({ studentId, defaults }: { studentId: string; defaults: StudentProfileDefaults }) {
  const [state, action, pending] = useActionState(updateStudentProfile, undefined);
  const errors = state?.errors ?? {};
  const field = (name: keyof StudentProfileDefaults) => ({
    id: name,
    name,
    defaultValue: defaults[name],
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": `${name}-error`,
  });

  return (
    <form onSubmit={submitWith(action)} className="@container space-y-5" noValidate>
      <input type="hidden" name="id" value={studentId} />
      {state?.message && <Alert kind={state.saved ? "success" : "error"}>{state.message}</Alert>}
      <div className="grid gap-5 @md:grid-cols-2">
        <div>
          <Label htmlFor="nisn">NISN</Label>
          <Input {...field("nisn")} inputMode="numeric" />
          <FieldError id="nisn-error" message={errors.nisn} />
        </div>
        <div>
          <Label htmlFor="entryYear">Angkatan</Label>
          <Input {...field("entryYear")} type="number" min={2000} />
          <FieldError id="entryYear-error" message={errors.entryYear} />
        </div>
        <div>
          <Label htmlFor="birthPlace">Tempat lahir</Label>
          <Input {...field("birthPlace")} />
          <FieldError id="birthPlace-error" message={errors.birthPlace} />
        </div>
        <div>
          <Label htmlFor="birthDate">Tanggal lahir</Label>
          <Input {...field("birthDate")} type="date" />
          <FieldError id="birthDate-error" message={errors.birthDate} />
        </div>
      </div>
      <div>
        <Label htmlFor="address">Alamat</Label>
        <Textarea {...field("address")} rows={3} />
        <FieldError id="address-error" message={errors.address} />
      </div>
      <div className="grid gap-5 @md:grid-cols-2">
        <div>
          <Label htmlFor="guardianName">Nama orang tua atau wali</Label>
          <Input {...field("guardianName")} />
          <FieldError id="guardianName-error" message={errors.guardianName} />
        </div>
        <div>
          <Label htmlFor="guardianPhone">HP orang tua atau wali</Label>
          <Input {...field("guardianPhone")} type="tel" />
          <FieldError id="guardianPhone-error" message={errors.guardianPhone} />
        </div>
      </div>
      <div className="border-t border-line pt-5">
        <Button type="submit" disabled={pending}>
          {pending ? "Menyimpan..." : "Simpan biodata"}
        </Button>
      </div>
    </form>
  );
}

export function StudentStatusForm({ studentId, status }: { studentId: string; status: keyof typeof STUDENT_STATUS }) {
  const [state, action, pending] = useActionState(updateStudentStatus, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={studentId} />
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <Select name="status" defaultValue={status} aria-label="Status siswa">
            {Object.entries(STUDENT_STATUS).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" size="field" variant="inverted" disabled={pending}>
          {pending ? "..." : "Simpan"}
        </Button>
      </div>
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}
