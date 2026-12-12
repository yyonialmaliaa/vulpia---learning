"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { deleteOutcome, saveOutcome, type OutcomeFormState } from "@/app/(app)/kurikulum/mapel/actions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";

export type Outcome = { id: string; code: string; phase: string | null; description: string };

function OutcomeForm({ subjectId, outcome, suggestedCode, onDone }: { subjectId: string; outcome?: Outcome; suggestedCode?: string; onDone: () => void }) {
  const [state, action, pending] = useActionState(async (prev: OutcomeFormState, formData: FormData) => {
    const result = await saveOutcome(prev, formData);
    if (result?.done) onDone();
    return result;
  }, undefined);
  const errors = state?.errors ?? {};
  const prefix = outcome?.id ?? "baru";

  return (
    <form onSubmit={submitWith(action)} className="@container space-y-4 rounded-2xl bg-canvas p-4" noValidate>
      <input type="hidden" name="subjectId" value={subjectId} />
      {outcome && <input type="hidden" name="outcomeId" value={outcome.id} />}
      <div className="grid gap-4 @sm:grid-cols-2">
        <div>
          <Label htmlFor={`${prefix}-code`}>Kode TP</Label>
          <Input id={`${prefix}-code`} name="code" defaultValue={outcome?.code ?? suggestedCode} aria-invalid={errors.code ? true : undefined} aria-describedby={`${prefix}-code-error`} />
          <FieldError id={`${prefix}-code-error`} message={errors.code} />
        </div>
        <div>
          <Label htmlFor={`${prefix}-phase`}>Fase</Label>
          <Select id={`${prefix}-phase`} name="phase" defaultValue={outcome?.phase ?? "E"}>
            <option value="E">Fase E (kelas X)</option>
            <option value="F">Fase F (kelas XI dan XII)</option>
            <option value="">Tanpa fase</option>
          </Select>
        </div>
      </div>
      <div>
        <Label htmlFor={`${prefix}-description`}>Tujuan pembelajaran</Label>
        <Textarea
          id={`${prefix}-description`}
          name="description"
          rows={3}
          defaultValue={outcome?.description}
          placeholder="Peserta didik mampu ..."
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={`${prefix}-description-error`}
        />
        <FieldError id={`${prefix}-description-error`} message={errors.description} />
      </div>
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Menyimpan..." : outcome ? "Simpan" : "Tambahkan"}
        </Button>
        <Button variant="ghost" size="sm" onClick={onDone} disabled={pending}>
          Batal
        </Button>
      </div>
    </form>
  );
}

function DeleteOutcome({ outcome }: { outcome: Outcome }) {
  const [state, action, pending] = useActionState(deleteOutcome, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="outcomeId" value={outcome.id} />
      <ConfirmAction label="Hapus" confirmLabel="Ya, hapus" question={`Hapus ${outcome.code}?`} icon={Trash2} danger pending={pending} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}

export function OutcomeList({ subjectId, outcomes }: { subjectId: string; outcomes: Outcome[] }) {
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {outcomes.length === 0 && editing !== "baru" && (
        <p className="rounded-2xl bg-canvas p-4 text-sm text-ink-muted">Belum ada tujuan pembelajaran. Tambahkan supaya guru bisa mengaitkan materi dan tugas.</p>
      )}
      <ol className="space-y-2">
        {outcomes.map((outcome) =>
          editing === outcome.id ? (
            <li key={outcome.id}>
              <OutcomeForm subjectId={subjectId} outcome={outcome} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <li key={outcome.id} className="rounded-2xl bg-canvas p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm font-extrabold">{outcome.code}</span>
                {outcome.phase && <Badge tone="periwinkle">Fase {outcome.phase}</Badge>}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{outcome.description}</p>
              <div className="mt-3 flex flex-wrap items-start gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditing(outcome.id)}>
                  <Pencil aria-hidden />
                  Ubah
                  <span className="sr-only"> {outcome.code}</span>
                </Button>
                <DeleteOutcome outcome={outcome} />
              </div>
            </li>
          ),
        )}
      </ol>
      {editing === "baru" ? (
        <OutcomeForm subjectId={subjectId} suggestedCode={`TP ${outcomes.length + 1}`} onDone={() => setEditing(null)} />
      ) : (
        <Button variant="secondary" size="sm" onClick={() => setEditing("baru")}>
          <Plus aria-hidden />
          Tambah tujuan pembelajaran
        </Button>
      )}
    </div>
  );
}
