"use client";

import { Check, FilePlus2, RefreshCw, RotateCcw, Save, Send, Trash2 } from "lucide-react";
import { useActionState } from "react";
import { decideReport } from "@/app/(app)/kepala-sekolah/laporan/actions";
import { createReport, deleteReport, submitReport, updateReport } from "@/app/(app)/kurikulum/laporan/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import type { ReportType } from "@/generated/prisma/enums";
import { submitWith } from "@/lib/form-submit";
import { REPORT_TYPE } from "@/lib/labels";

const TYPE_HINT: Record<ReportType, string> = {
  SEMESTER_SUMMARY: "Rata-rata, ketuntasan, keaktifan, dan nilai akhir yang sudah final per rombel.",
  GRADE_RECAP: "Rata-rata nilai dan ketuntasan per rombel, atau per mapel kalau memilih satu rombel.",
  ACTIVITY_RECAP: "Persentase tugas dan kuis yang dikerjakan tepat waktu per rombel.",
  CLASS_PROGRESS: "Jumlah materi, tugas, kuis, dan status modul ajar tiap kelas.",
};

export function CreateReportForm({ groups }: { groups: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createReport, undefined);
  const errors = state?.errors ?? {};
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <fieldset aria-describedby="type-error">
        <legend className="mb-2 font-display text-sm font-semibold">Jenis laporan</legend>
        <div className="grid gap-2">
          {(Object.keys(REPORT_TYPE) as ReportType[]).map((key) => (
            <label key={key} className="flex cursor-pointer gap-3 rounded-2xl bg-white p-3 ring-1 ring-line transition has-checked:bg-primary-50 has-checked:ring-primary-300">
              <input type="radio" name="type" value={key} className="mt-0.5 size-4 accent-primary-500" />
              <span>
                <span className="block font-display text-sm font-semibold">{REPORT_TYPE[key]}</span>
                <span className="block text-xs text-ink-muted">{TYPE_HINT[key]}</span>
              </span>
            </label>
          ))}
        </div>
        <FieldError id="type-error" message={errors.type} />
      </fieldset>
      <div>
        <Label htmlFor="classGroupId">Cakupan</Label>
        <Select id="classGroupId" name="classGroupId" defaultValue="">
          <option value="">Semua rombel</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
        <FieldError id="classGroupId-error" message={errors.classGroupId} />
      </div>
      <div>
        <Label htmlFor="summary">
          Ringkasan <span className="font-normal text-ink-muted">(bisa diisi nanti)</span>
        </Label>
        <Textarea id="summary" name="summary" rows={3} />
      </div>
      <Button type="submit" disabled={pending}>
        <FilePlus2 aria-hidden />
        {pending ? "Menyusun..." : "Susun laporan"}
      </Button>
    </form>
  );
}

export function EditReportForm({ reportId, title, summary }: { reportId: string; title: string; summary: string }) {
  const [state, action, pending] = useActionState(updateReport, undefined);
  const errors = state?.errors ?? {};
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="reportId" value={reportId} />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor="title">Judul</Label>
        <Input id="title" name="title" defaultValue={title} aria-invalid={errors.title ? true : undefined} aria-describedby="title-error" />
        <FieldError id="title-error" message={errors.title} />
      </div>
      <div>
        <Label htmlFor="summary">Ringkasan dan temuan</Label>
        <Textarea id="summary" name="summary" rows={5} defaultValue={summary} placeholder="Apa yang menonjol dari data ini, dan apa tindak lanjutnya." />
        <FieldError id="summary-error" message={errors.summary} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="intent" value="save" disabled={pending}>
          <Save aria-hidden />
          Simpan
        </Button>
        <Button type="submit" name="intent" value="refresh" variant="outline" disabled={pending}>
          <RefreshCw aria-hidden />
          Perbarui data
        </Button>
      </div>
    </form>
  );
}

export function SubmitReport({ reportId, resubmit }: { reportId: string; resubmit: boolean }) {
  const [state, action, pending] = useActionState(submitReport, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="reportId" value={reportId} />
      <ConfirmAction
        label={resubmit ? "Ajukan ulang" : "Ajukan ke kepala sekolah"}
        confirmLabel="Ya, ajukan"
        question="Setelah diajukan, laporan tidak bisa diubah sampai kepala sekolah memutuskan."
        icon={Send}
        trigger="inverted"
        pending={pending}
      />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}

export function DeleteReport({ reportId }: { reportId: string }) {
  const [state, action, pending] = useActionState(deleteReport, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="reportId" value={reportId} />
      <ConfirmAction label="Hapus draf" confirmLabel="Ya, hapus" question="Draf laporan dihapus permanen." icon={Trash2} danger trigger="ghost" pending={pending} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}

export function DecisionForm({ reportId }: { reportId: string }) {
  const [state, action, pending] = useActionState(decideReport, undefined);
  return (
    <form onSubmit={submitWith(action)} className="space-y-3" noValidate>
      <input type="hidden" name="reportId" value={reportId} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor="note">
          Catatan <span className="font-normal text-ink-muted">(wajib kalau dikembalikan)</span>
        </Label>
        <Textarea id="note" name="note" rows={4} aria-invalid={state?.noteError ? true : undefined} aria-describedby="note-error" />
        <FieldError id="note-error" message={state?.noteError} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="approve" variant="lime" disabled={pending}>
          <Check aria-hidden />
          Setujui
        </Button>
        <Button type="submit" name="decision" value="reject" variant="outline" disabled={pending}>
          <RotateCcw aria-hidden />
          Kembalikan
        </Button>
      </div>
    </form>
  );
}
