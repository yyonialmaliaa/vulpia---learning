"use client";

import { Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { deleteMaterial, deleteSection, saveSection, setMaterialStatus, type SectionState } from "@/app/(app)/guru/kelas/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";

function SectionForm({ courseId, section, onDone }: { courseId: string; section?: { id: string; title: string; description: string }; onDone?: () => void }) {
  const [state, action, pending] = useActionState(async (prev: SectionState, formData: FormData) => {
    const result = await saveSection(prev, formData);
    if (result?.done) onDone?.();
    return result;
  }, undefined);
  const p = section?.id ?? "bab-baru";

  return (
    <form onSubmit={submitWith(action)} className="space-y-3" noValidate>
      <input type="hidden" name="courseId" value={courseId} />
      {section && <input type="hidden" name="sectionId" value={section.id} />}
      <div>
        <Label htmlFor={`${p}-title`}>Judul bab</Label>
        <Input id={`${p}-title`} name="title" defaultValue={section?.title} placeholder="Bab 4: ..." aria-invalid={state?.errors?.title ? true : undefined} aria-describedby={`${p}-title-error`} />
        <FieldError id={`${p}-title-error`} message={state?.errors?.title} />
      </div>
      <div>
        <Label htmlFor={`${p}-description`}>
          Keterangan <span className="font-normal text-ink-muted">(opsional)</span>
        </Label>
        <Textarea id={`${p}-description`} name="description" rows={2} defaultValue={section?.description} />
      </div>
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {!section && <Plus aria-hidden />}
          {pending ? "Menyimpan..." : section ? "Simpan" : "Tambah bab"}
        </Button>
        {onDone && (
          <Button variant="ghost" size="sm" onClick={onDone}>
            Batal
          </Button>
        )}
      </div>
    </form>
  );
}

export function AddSection({ courseId }: { courseId: string }) {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Tambah bab
      </Button>
    );
  }
  return (
    <div className="rounded-2xl bg-white p-5 shadow-card">
      <SectionForm
        key={round}
        courseId={courseId}
        onDone={() => {
          setRound((r) => r + 1);
          setOpen(false);
        }}
      />
    </div>
  );
}

export function SectionActions({ courseId, section, empty }: { courseId: string; section: { id: string; title: string; description: string }; empty: boolean }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(deleteSection, undefined);

  if (editing) {
    return (
      <div className="mt-3 w-full rounded-2xl bg-canvas p-4">
        <SectionForm courseId={courseId} section={section} onDone={() => setEditing(false)} />
      </div>
    );
  }
  return (
    <div className="flex shrink-0 flex-wrap items-start gap-1.5">
      <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
        <Pencil aria-hidden />
        Ubah bab
      </Button>
      {empty && (
        <form action={action}>
          <input type="hidden" name="courseId" value={courseId} />
          <input type="hidden" name="sectionId" value={section.id} />
          <ConfirmAction label="Hapus bab" confirmLabel="Ya, hapus" question={`Hapus bab "${section.title}"?`} icon={Trash2} danger trigger="ghost" pending={pending} />
        </form>
      )}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </div>
  );
}

export function MaterialActions({ courseId, materialId, title, published }: { courseId: string; materialId: string; title: string; published: boolean }) {
  const [statusState, statusAction, switching] = useActionState(setMaterialStatus, undefined);
  const [deleteState, deleteAction, deleting] = useActionState(deleteMaterial, undefined);
  return (
    <div className="flex flex-wrap items-start gap-1.5">
      <form action={statusAction}>
        <input type="hidden" name="courseId" value={courseId} />
        <input type="hidden" name="materialId" value={materialId} />
        <input type="hidden" name="publish" value={String(!published)} />
        <Button type="submit" variant="ghost" size="sm" disabled={switching}>
          {published ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          {switching ? "..." : published ? "Jadikan draf" : "Terbitkan"}
          <span className="sr-only"> {title}</span>
        </Button>
      </form>
      <form action={deleteAction}>
        <input type="hidden" name="courseId" value={courseId} />
        <input type="hidden" name="materialId" value={materialId} />
        <ConfirmAction
          label="Hapus"
          confirmLabel="Ya, hapus"
          question={`Materi "${title}" dan filenya dihapus permanen, termasuk catatan siswa yang sudah menyelesaikannya.`}
          icon={Trash2}
          danger
          trigger="ghost"
          pending={deleting}
        />
      </form>
      {(statusState?.error || deleteState?.error) && <Alert kind="error">{statusState?.error ?? deleteState?.error}</Alert>}
    </div>
  );
}
