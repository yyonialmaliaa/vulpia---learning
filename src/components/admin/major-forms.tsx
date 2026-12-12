"use client";

import { useActionState, useState } from "react";
import { removeMajor, saveMajor, type MajorState } from "@/app/(app)/admin/rombel/jurusan/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";

export function MajorForm({ defaults, onDone }: { defaults?: { id: string; code: string; name: string }; onDone?: () => void }) {
  const [round, setRound] = useState(0);
  const [state, action, pending] = useActionState(async (prev: MajorState, formData: FormData) => {
    const result = await saveMajor(prev, formData);
    if (result?.message) {
      if (!defaults) setRound((r) => r + 1);
      onDone?.();
    }
    return result;
  }, undefined);
  const errors = state?.errors ?? {};
  const prefix = defaults ? `m-${defaults.id}` : "m-baru";
  return (
    <form key={round} onSubmit={submitWith(action)} className="space-y-3" noValidate>
      {defaults && <input type="hidden" name="majorId" value={defaults.id} />}
      {state?.message && !defaults && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div>
          <Label htmlFor={`${prefix}-code`}>Kode</Label>
          <Input id={`${prefix}-code`} name="code" defaultValue={defaults?.code} placeholder="PPLG" autoCapitalize="characters" aria-invalid={errors.code ? true : undefined} aria-describedby={`${prefix}-code-error`} />
          <FieldError id={`${prefix}-code-error`} message={errors.code} />
        </div>
        <div>
          <Label htmlFor={`${prefix}-name`}>Nama jurusan</Label>
          <Input id={`${prefix}-name`} name="name" defaultValue={defaults?.name} placeholder="Pengembangan Perangkat Lunak dan Gim" aria-invalid={errors.name ? true : undefined} aria-describedby={`${prefix}-name-error`} />
          <FieldError id={`${prefix}-name-error`} message={errors.name} />
        </div>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Menyimpan..." : defaults ? "Simpan" : "Tambah jurusan"}
      </Button>
    </form>
  );
}

export function MajorRow({ major }: { major: { id: string; code: string; name: string; isActive: boolean; used: boolean; classGroups: number } }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(removeMajor, undefined);
  if (editing) {
    return (
      <div className="rounded-xl bg-canvas p-4">
        <MajorForm defaults={major} onDone={() => setEditing(false)} />
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setEditing(false)}>
          Batal
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3 py-3">
      <span className="w-16 shrink-0 font-display text-sm font-bold">{major.code}</span>
      <span className="min-w-0 flex-1">
        <span className={major.isActive ? "block text-sm" : "block text-sm text-ink-muted line-through"}>{major.name}</span>
        <span className="block text-xs text-ink-muted">{major.classGroups ? `${major.classGroups} rombel` : "Belum dipakai rombel"}</span>
      </span>
      <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
        Ubah
      </Button>
      <form action={action}>
        <input type="hidden" name="majorId" value={major.id} />
        <Button type="submit" variant="ghost" size="sm" disabled={pending}>
          {major.used ? (major.isActive ? "Nonaktifkan" : "Aktifkan") : "Hapus"}
        </Button>
      </form>
      {(state?.error || state?.message) && <p className="w-full text-xs text-ink-muted">{state.error ?? state.message}</p>}
    </div>
  );
}
