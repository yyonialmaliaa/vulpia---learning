"use client";

import { Save } from "lucide-react";
import { useActionState, type ReactNode } from "react";
import { saveSettings } from "@/app/(app)/admin/pengaturan/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";

function SettingsForm({ section, children }: { section: string; children: (errors: Partial<Record<string, string>>) => ReactNode }) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="section" value={section} />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {children(state?.errors ?? {})}
      <Button type="submit" disabled={pending}>
        <Save aria-hidden />
        {pending ? "Menyimpan..." : "Simpan"}
      </Button>
    </form>
  );
}

function Field({ name, label, defaultValue, errors, type = "text", hint }: { name: string; label: string; defaultValue: string | number; errors: Partial<Record<string, string>>; type?: string; hint?: string }) {
  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} defaultValue={defaultValue} aria-invalid={errors[name] ? true : undefined} aria-describedby={`${name}-error`} />
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      <FieldError id={`${name}-error`} message={errors[name]} />
    </div>
  );
}

export function SchoolProfileForm({ defaults }: { defaults: { name: string; address?: string; phone?: string; email?: string } }) {
  return (
    <SettingsForm section="profile">
      {(errors) => (
        <>
          <Field name="name" label="Nama sekolah" defaultValue={defaults.name} errors={errors} hint="Tampil di bagian atas setiap halaman." />
          <Field name="address" label="Alamat" defaultValue={defaults.address ?? ""} errors={errors} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="phone" label="Telepon" defaultValue={defaults.phone ?? ""} errors={errors} />
            <Field name="email" label="Email" type="email" defaultValue={defaults.email ?? ""} errors={errors} />
          </div>
        </>
      )}
    </SettingsForm>
  );
}

export function UploadLimitsForm({ defaults, available }: { defaults: { maxSizeMb: number; extensions: string[] }; available: string[] }) {
  return (
    <SettingsForm section="upload">
      {(errors) => (
        <>
          <Field name="maxSizeMb" label="Ukuran maksimal per file (MB)" type="number" defaultValue={defaults.maxSizeMb} errors={errors} />
          <fieldset aria-describedby="extensions-error">
            <legend className="mb-2 font-display text-sm font-semibold">Jenis file yang boleh diunggah</legend>
            <div className="flex flex-wrap gap-2">
              {available.map((ext) => (
                <label key={ext} className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-medium ring-1 ring-line transition has-checked:bg-primary-50 has-checked:ring-primary-300">
                  <input type="checkbox" name="extensions" value={ext} defaultChecked={defaults.extensions.includes(ext)} className="size-4 accent-primary-500" />
                  {ext.toUpperCase()}
                </label>
              ))}
            </div>
            <FieldError id="extensions-error" message={errors.extensions} />
          </fieldset>
        </>
      )}
    </SettingsForm>
  );
}

export function LoginSecurityForm({ defaults }: { defaults: { maxFailedAttempts: number; lockMinutes: number; sessionHours: number } }) {
  return (
    <SettingsForm section="security">
      {(errors) => (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="maxFailedAttempts" label="Batas salah password" type="number" defaultValue={defaults.maxFailedAttempts} errors={errors} hint="Sebelum akun dikunci sementara." />
          <Field name="lockMinutes" label="Lama dikunci (menit)" type="number" defaultValue={defaults.lockMinutes} errors={errors} />
          <Field name="sessionHours" label="Durasi sesi (jam)" type="number" defaultValue={defaults.sessionHours} errors={errors} hint="Setelah ini pengguna perlu masuk lagi." />
        </div>
      )}
    </SettingsForm>
  );
}
