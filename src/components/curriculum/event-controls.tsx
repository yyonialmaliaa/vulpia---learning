"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { deleteEvent, saveEvent, type EventFormState } from "@/app/(app)/kurikulum/kalender/actions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";
import { EVENT_TYPE } from "@/lib/labels";

export type EventValues = { id?: string; title: string; type: keyof typeof EVENT_TYPE; startDate: string; endDate: string; description: string };

export function EventForm({ academicYearId, defaults, onDone }: { academicYearId: string; defaults: EventValues; onDone?: () => void }) {
  const [state, action, pending] = useActionState(async (prev: EventFormState, formData: FormData) => {
    const result = await saveEvent(prev, formData);
    if (result?.done) onDone?.();
    return result;
  }, undefined);
  const errors = state?.errors ?? {};
  const p = defaults.id ?? "baru";
  const invalid = (field: keyof typeof errors) => ({ "aria-invalid": errors[field] ? true : undefined, "aria-describedby": `${p}-${field}-error` });

  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="academicYearId" value={academicYearId} />
      {defaults.id && <input type="hidden" name="eventId" value={defaults.id} />}
      {!defaults.id && state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor={`${p}-title`}>Judul agenda</Label>
        <Input id={`${p}-title`} name="title" defaultValue={defaults.title} {...invalid("title")} />
        <FieldError id={`${p}-title-error`} message={errors.title} />
      </div>
      <div>
        <Label htmlFor={`${p}-type`}>Jenis</Label>
        <Select id={`${p}-type`} name="type" defaultValue={defaults.type} {...invalid("type")}>
          {Object.entries(EVENT_TYPE).map(([value, meta]) => (
            <option key={value} value={value}>
              {meta.label}
            </option>
          ))}
        </Select>
        <p className="mt-1.5 text-xs text-ink-muted">Libur dan ujian membuat hari itu tanpa pelajaran reguler di jadwal siswa dan guru.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor={`${p}-start`}>Mulai</Label>
          <Input id={`${p}-start`} name="startDate" type="date" defaultValue={defaults.startDate} {...invalid("startDate")} aria-describedby={`${p}-startDate-error`} />
        </div>
        <div>
          <Label htmlFor={`${p}-end`}>Selesai</Label>
          <Input id={`${p}-end`} name="endDate" type="date" defaultValue={defaults.endDate} {...invalid("endDate")} aria-describedby={`${p}-endDate-error`} />
        </div>
      </div>
      <FieldError id={`${p}-startDate-error`} message={errors.startDate} />
      <FieldError id={`${p}-endDate-error`} message={errors.endDate} />
      <div>
        <Label htmlFor={`${p}-description`}>
          Keterangan <span className="font-normal text-ink-muted">(opsional)</span>
        </Label>
        <Textarea id={`${p}-description`} name="description" rows={2} defaultValue={defaults.description} {...invalid("description")} />
        <FieldError id={`${p}-description-error`} message={errors.description} />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size={defaults.id ? "sm" : "md"} disabled={pending} className={defaults.id ? undefined : "w-full"}>
          {!defaults.id && <Plus aria-hidden />}
          {pending ? "Menyimpan..." : defaults.id ? "Simpan" : "Tambah agenda"}
        </Button>
        {defaults.id && (
          <Button variant="ghost" size="sm" onClick={onDone} disabled={pending}>
            Batal
          </Button>
        )}
      </div>
    </form>
  );
}

export function EventItem({ academicYearId, event, rangeLabel, readOnly }: { academicYearId: string; event: EventValues & { id: string }; rangeLabel: string; readOnly: boolean }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(deleteEvent, undefined);

  if (editing) {
    return (
      <li className="rounded-2xl bg-canvas p-4">
        <EventForm academicYearId={academicYearId} defaults={event} onDone={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li className="rounded-2xl bg-canvas p-3.5">
      <div className="flex items-start gap-3">
        <Badge tone={EVENT_TYPE[event.type].tone} className="mt-0.5 w-20 shrink-0 justify-center">
          {EVENT_TYPE[event.type].label}
        </Badge>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{event.title}</p>
          <p className="text-xs text-ink-muted">{rangeLabel}</p>
          {event.description && <p className="mt-1 text-xs text-ink-soft">{event.description}</p>}
        </div>
      </div>
      {!readOnly && (
        <div className="mt-2.5 flex flex-wrap items-start gap-2 pl-[5.75rem]">
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            <Pencil aria-hidden />
            Ubah
            <span className="sr-only"> {event.title}</span>
          </Button>
          <form action={action}>
            <input type="hidden" name="eventId" value={event.id} />
            <ConfirmAction label="Hapus" confirmLabel="Ya, hapus" question={`Hapus agenda "${event.title}"?`} icon={Trash2} danger pending={pending} />
          </form>
          {state?.error && <Alert kind="error">{state.error}</Alert>}
        </div>
      )}
    </li>
  );
}
