"use client";

import { Check, Megaphone, Save, Trash2, X } from "lucide-react";
import { useActionState } from "react";
import { announceSchedule, clearExamSlot, deletePeriod, saveExamSlot, savePeriod } from "@/app/(app)/kurikulum/jadwal/ujian/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FIELD_COMPACT, FieldError, Input, Label, Select } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";

export type PeriodDefaults = { id?: string; name: string; type: "MIDTERM" | "FINAL"; startDate: string; endDate: string };

export function PeriodForm({ semesterId, defaults }: { semesterId: string; defaults: PeriodDefaults }) {
  const [state, action, pending] = useActionState(savePeriod, undefined);
  const errors = state?.errors ?? {};
  const invalid = (field: keyof typeof errors) => ({ "aria-invalid": errors[field] ? true : undefined, "aria-describedby": `${field}-error` });
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="semesterId" value={semesterId} />
      {defaults.id && <input type="hidden" name="periodId" value={defaults.id} />}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor="name">Nama periode</Label>
        <Input id="name" name="name" defaultValue={defaults.name} placeholder="Sumatif Akhir Semester Ganjil" {...invalid("name")} />
        <FieldError id="name-error" message={errors.name} />
      </div>
      <div>
        <Label htmlFor="type">Jenis</Label>
        <Select id="type" name="type" defaultValue={defaults.type} {...invalid("type")}>
          <option value="MIDTERM">Sumatif tengah semester (STS)</option>
          <option value="FINAL">Sumatif akhir semester (SAS)</option>
        </Select>
        <FieldError id="type-error" message={errors.type} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="startDate">Mulai</Label>
          <Input id="startDate" name="startDate" type="date" defaultValue={defaults.startDate} {...invalid("startDate")} />
          <FieldError id="startDate-error" message={errors.startDate} />
        </div>
        <div>
          <Label htmlFor="endDate">Selesai</Label>
          <Input id="endDate" name="endDate" type="date" defaultValue={defaults.endDate} {...invalid("endDate")} />
          <FieldError id="endDate-error" message={errors.endDate} />
        </div>
      </div>
      {!defaults.id && (
        <label className="flex items-start gap-3 rounded-2xl bg-canvas p-3.5 text-sm">
          <input type="checkbox" name="addToCalendar" defaultChecked className="mt-0.5 size-4 accent-primary-500" />
          <span>
            <span className="block font-semibold">Catat di kalender akademik</span>
            <span className="text-ink-muted">Hari ujian tampil sebagai pekan ujian dan pelajaran reguler tidak muncul di jadwal.</span>
          </span>
        </label>
      )}
      <Button type="submit" disabled={pending}>
        <Save aria-hidden />
        {pending ? "Menyimpan..." : defaults.id ? "Simpan perubahan" : "Buat periode"}
      </Button>
    </form>
  );
}

export function DeletePeriod({ periodId }: { periodId: string }) {
  const [state, action, pending] = useActionState(deletePeriod, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="periodId" value={periodId} />
      <ConfirmAction label="Hapus periode" confirmLabel="Ya, hapus" question="Periode, semua jadwalnya, dan catatannya di kalender dihapus." icon={Trash2} danger pending={pending} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}

export function AnnounceSchedule({ periodId }: { periodId: string }) {
  const [state, action, pending] = useActionState(announceSchedule, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="periodId" value={periodId} />
      {state?.message ? (
        <Alert kind="success">{state.message}</Alert>
      ) : (
        <ConfirmAction
          label="Umumkan ke guru dan siswa"
          confirmLabel="Ya, kirim notifikasi"
          question="Guru dan siswa di rombel yang sudah punya jadwal mendapat notifikasi."
          icon={Megaphone}
          trigger="inverted"
          pending={pending}
        />
      )}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}

export function ExamSlotRow({
  periodId,
  courseId,
  label,
  days,
  defaults,
  scheduled,
  locked,
}: {
  periodId: string;
  courseId: string;
  label: string;
  days: { value: string; label: string }[];
  defaults: { date: string; startTime: string; endTime: string; room: string };
  scheduled: boolean;
  locked: boolean;
}) {
  const [saved, save, saving] = useActionState(saveExamSlot, undefined);
  const [cleared, clear, clearing] = useActionState(clearExamSlot, undefined);
  const error = saved?.error ?? cleared?.error;
  return (
    <div className="space-y-2">
      <form onSubmit={submitWith(save)} className="flex flex-wrap items-center gap-2" aria-label={`Jadwal ujian ${label}`}>
        <input type="hidden" name="periodId" value={periodId} />
        <input type="hidden" name="courseId" value={courseId} />
        <span className="w-36">
          <select name="date" defaultValue={defaults.date} disabled={locked} aria-label={`Tanggal ${label}`} className={FIELD_COMPACT}>
            <option value="">Tanggal</option>
            {days.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </span>
        <span className="w-24">
          <input type="time" name="startTime" defaultValue={defaults.startTime} disabled={locked} aria-label={`Jam mulai ${label}`} className={FIELD_COMPACT} />
        </span>
        <span className="w-24">
          <input type="time" name="endTime" defaultValue={defaults.endTime} disabled={locked} aria-label={`Jam selesai ${label}`} className={FIELD_COMPACT} />
        </span>
        <span className="w-24">
          <input name="room" defaultValue={defaults.room} disabled={locked} placeholder="Ruang" aria-label={`Ruang ${label}`} className={FIELD_COMPACT} />
        </span>
        {!locked && (
          <Button type="submit" size="icon-sm" variant={scheduled ? "outline" : "primary"} disabled={saving} aria-label={`Simpan jadwal ${label}`}>
            {saved?.message && !saving ? <Check aria-hidden /> : <Save aria-hidden />}
          </Button>
        )}
      </form>
      {scheduled && !locked && (
        <form onSubmit={submitWith(clear)} className="inline">
          <input type="hidden" name="periodId" value={periodId} />
          <input type="hidden" name="courseId" value={courseId} />
          <Button type="submit" variant="ghost" size="sm" disabled={clearing}>
            <X aria-hidden />
            Kosongkan
          </Button>
        </form>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
