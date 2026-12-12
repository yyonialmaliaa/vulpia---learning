"use client";

import { CalendarRange, Play } from "lucide-react";
import { useActionState, useState } from "react";
import { activateSemester, updateSemesterDates } from "@/app/(app)/admin/tahun-ajaran/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FieldError, Input, Label } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";

export function SemesterDates({ semesterId, label, startDate, endDate }: { semesterId: string; label: string; startDate: string; endDate: string }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof updateSemesterDates>>, formData: FormData) => {
    const result = await updateSemesterDates(prev, formData);
    if (result?.done) setEditing(false);
    return result;
  }, undefined);

  if (!editing) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
        <CalendarRange aria-hidden />
        Ubah tanggal
        <span className="sr-only"> {label}</span>
      </Button>
    );
  }

  const errors = state?.errors ?? {};
  const prefix = `sem-${semesterId}`;
  return (
    <form onSubmit={submitWith(action)} className="mt-3 w-full rounded-2xl bg-canvas p-4" noValidate>
      <input type="hidden" name="id" value={semesterId} />
      <p className="mb-3 font-display text-sm font-bold">Tanggal {label}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${prefix}-start`}>Mulai</Label>
          <Input id={`${prefix}-start`} name="startDate" type="date" defaultValue={startDate} aria-invalid={errors.startDate ? true : undefined} aria-describedby={`${prefix}-start-error`} />
          <FieldError id={`${prefix}-start-error`} message={errors.startDate} />
        </div>
        <div>
          <Label htmlFor={`${prefix}-end`}>Selesai</Label>
          <Input id={`${prefix}-end`} name="endDate" type="date" defaultValue={endDate} aria-invalid={errors.endDate ? true : undefined} aria-describedby={`${prefix}-end-error`} />
          <FieldError id={`${prefix}-end-error`} message={errors.endDate} />
        </div>
      </div>
      {state?.error && (
        <Alert kind="error" className="mt-3">
          {state.error}
        </Alert>
      )}
      <div className="mt-4 flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Menyimpan..." : "Simpan tanggal"}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={pending}>
          Batal
        </Button>
      </div>
    </form>
  );
}

export function ActivateSemester({ semesterId, label, warnings }: { semesterId: string; label: string; warnings: string[] }) {
  const [state, action, pending] = useActionState(activateSemester, undefined);

  return (
    <form action={action}>
      <input type="hidden" name="id" value={semesterId} />
      <ConfirmAction
        label={`Aktifkan ${label}`}
        confirmLabel="Ya, aktifkan sekarang"
        trigger="inverted"
        icon={Play}
        pending={pending}
        question={
          <>
            <p>Semua dashboard langsung beralih ke {label}. Semester yang sedang aktif akan diarsipkan dan tidak bisa diubah lagi.</p>
            {warnings.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-tertiary-900">
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            )}
          </>
        }
      />
      {state?.error && (
        <Alert kind="error" className="mt-3">
          {state.error}
        </Alert>
      )}
    </form>
  );
}
