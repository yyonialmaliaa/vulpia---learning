"use client";

import { FileDown } from "lucide-react";
import { useActionState } from "react";
import { exportData } from "@/app/(app)/admin/backup/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { submitWith } from "@/lib/form-submit";

const OPTIONS = [
  { value: "pengguna", label: "Data pengguna", hint: "Nama, email, nomor induk, peran, dan status akun. Tanpa password." },
  { value: "siswa", label: "Data siswa", hint: "NIS, NISN, rombel tahun ini, dan status siswa." },
  { value: "guru", label: "Data guru", hint: "NIP, NUPTK, jabatan, dan status kepegawaian." },
  { value: "nilai-akhir", label: "Nilai akhir semester aktif", hint: "Nilai akhir, predikat, dan deskripsi tiap siswa per mapel." },
];

export function ExportForm() {
  const [state, action, pending] = useActionState(exportData, undefined);
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <fieldset>
        <legend className="sr-only">Data yang diekspor</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {OPTIONS.map((o, i) => (
            <label key={o.value} className="flex cursor-pointer gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-line transition has-checked:bg-primary-50 has-checked:ring-primary-300">
              <input type="radio" name="dataset" value={o.value} defaultChecked={i === 0} className="mt-0.5 size-4 accent-primary-500" />
              <span>
                <span className="block font-display text-sm font-semibold">{o.label}</span>
                <span className="block text-xs text-ink-muted">{o.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" disabled={pending}>
        <FileDown aria-hidden />
        {pending ? "Menyiapkan file..." : "Buat file CSV"}
      </Button>
    </form>
  );
}
