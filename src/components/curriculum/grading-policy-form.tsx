"use client";

import { Save } from "lucide-react";
import { useActionState, useState } from "react";
import { saveGradingPolicy } from "@/app/(app)/kurikulum/struktur/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";
import { cn } from "@/lib/utils";

const FIELDS = [
  { name: "assignmentWeight", label: "Tugas" },
  { name: "quizWeight", label: "Kuis dan UH" },
  { name: "midtermWeight", label: "STS" },
  { name: "finalWeight", label: "SAS" },
] as const;

export function GradingPolicyForm({ academicYearId, defaults }: { academicYearId: string; defaults: Record<(typeof FIELDS)[number]["name"], number> }) {
  const [state, action, pending] = useActionState(saveGradingPolicy, undefined);
  const [values, setValues] = useState(defaults);
  const total = FIELDS.reduce((sum, f) => sum + (Number(values[f.name]) || 0), 0);
  return (
    <form onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="academicYearId" value={academicYearId} />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map((f) => (
          <div key={f.name}>
            <Label htmlFor={f.name}>{f.label} (%)</Label>
            <Input id={f.name} name={f.name} type="number" min={0} max={100} value={values[f.name]} onChange={(e) => setValues((v) => ({ ...v, [f.name]: Number(e.target.value) }))} />
          </div>
        ))}
      </div>
      <p className={cn("text-sm font-semibold", total === 100 ? "text-secondary-800" : "text-red-600")}>Jumlah {total} dari 100</p>
      <Button type="submit" disabled={pending}>
        <Save aria-hidden />
        {pending ? "Menyimpan..." : "Simpan bobot"}
      </Button>
    </form>
  );
}
