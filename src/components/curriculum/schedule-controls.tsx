"use client";

import { Plus, X } from "lucide-react";
import { useActionState, useState } from "react";
import { addSlot, deleteSlot } from "@/app/(app)/kurikulum/jadwal/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { clock, SCHEDULE_BLOCKS, SCHOOL_DAYS } from "@/lib/curriculum/schedule";
import { DAY_NAMES } from "@/lib/datetime";
import { submitWith } from "@/lib/form-submit";
import { cn } from "@/lib/utils";

export function SlotForm({ courses, roomHint }: { courses: { id: string; label: string }[]; roomHint: string }) {
  const [state, action, pending] = useActionState(addSlot, undefined);
  const [start, setStart] = useState(SCHEDULE_BLOCKS[0][0]);
  const [end, setEnd] = useState(SCHEDULE_BLOCKS[0][1]);
  const errors = state?.errors ?? {};

  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div>
        <Label htmlFor="courseId">Mapel</Label>
        <Select id="courseId" name="courseId" aria-invalid={errors.courseId ? true : undefined} aria-describedby="courseId-error">
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </Select>
        <FieldError id="courseId-error" message={errors.courseId} />
      </div>
      <div>
        <Label htmlFor="dayOfWeek">Hari</Label>
        <Select id="dayOfWeek" name="dayOfWeek" aria-invalid={errors.dayOfWeek ? true : undefined} aria-describedby="dayOfWeek-error">
          {SCHOOL_DAYS.map((d) => (
            <option key={d} value={d}>
              {DAY_NAMES[d]}
            </option>
          ))}
        </Select>
        <FieldError id="dayOfWeek-error" message={errors.dayOfWeek} />
      </div>
      <fieldset>
        <legend className="mb-1.5 font-display text-sm font-semibold">Jam</legend>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {SCHEDULE_BLOCKS.map(([s, e], i) => {
            const active = start === s && end === e;
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStart(s);
                  setEnd(e);
                }}
                aria-pressed={active}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition",
                  active ? "bg-ink text-white" : "bg-canvas text-ink-soft hover:bg-primary-50",
                )}
              >
                Blok {i + 1} · {clock(s)}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="startTime" className="mb-1 block text-xs font-medium text-ink-muted">
              Mulai
            </label>
            <Input id="startTime" name="startTime" type="time" step={300} value={start} onChange={(e) => setStart(e.target.value)} aria-invalid={errors.startTime ? true : undefined} aria-describedby="startTime-error" />
            <FieldError id="startTime-error" message={errors.startTime} />
          </div>
          <div>
            <label htmlFor="endTime" className="mb-1 block text-xs font-medium text-ink-muted">
              Selesai
            </label>
            <Input id="endTime" name="endTime" type="time" step={300} value={end} onChange={(e) => setEnd(e.target.value)} aria-invalid={errors.endTime ? true : undefined} aria-describedby="endTime-error" />
            <FieldError id="endTime-error" message={errors.endTime} />
          </div>
        </div>
      </fieldset>
      <div>
        <Label htmlFor="room">Ruang</Label>
        <Input id="room" name="room" placeholder={roomHint || "R. 101"} />
        <p className="mt-1.5 text-xs text-ink-muted">Kosongkan untuk memakai ruang rombel.</p>
      </div>
      <Button type="submit" disabled={pending || courses.length === 0} className="w-full">
        <Plus aria-hidden />
        {pending ? "Mengecek bentrok..." : "Tambah ke jadwal"}
      </Button>
    </form>
  );
}

export function DeleteSlot({ slotId, label }: { slotId: string; label: string }) {
  const [asking, setAsking] = useState(false);
  const [state, action, pending] = useActionState(deleteSlot, undefined);

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        aria-label={`Hapus jadwal ${label}`}
        className="grid size-8 shrink-0 place-items-center rounded-full text-ink-muted transition hover:bg-red-50 hover:text-red-600"
      >
        <X className="size-4" aria-hidden />
      </button>
    );
  }
  return (
    <form action={action} className="flex shrink-0 flex-col items-end gap-1">
      <input type="hidden" name="id" value={slotId} />
      <div className="flex gap-1">
        <button type="submit" disabled={pending} className="rounded-full bg-red-600 px-2.5 py-1 font-display text-xs font-semibold text-white disabled:opacity-60">
          {pending ? "..." : "Hapus"}
        </button>
        <button type="button" onClick={() => setAsking(false)} className="rounded-full px-2 py-1 text-xs font-semibold text-ink-soft hover:bg-canvas">
          Batal
        </button>
      </div>
      {state?.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
