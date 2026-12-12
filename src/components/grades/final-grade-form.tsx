"use client";

import { CheckCheck, Save } from "lucide-react";
import { useActionState, useState } from "react";
import { saveFinalGrades } from "@/app/(app)/guru/nilai/actions";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FIELD_COMPACT } from "@/components/ui/input";
import { submitWith } from "@/lib/form-submit";
import { describe, predicate } from "@/lib/grade-scale";
import { cn, formatDecimal } from "@/lib/utils";

export type GradeRow = {
  studentId: string;
  name: string;
  nis: string | null;
  components: { label: string; value: number | null; note: string | null }[];
  computed: number | null;
  saved: { score: number; description: string | null } | null;
  defaultDescription: string;
};

const PREDICATE_TONE: Record<string, BadgeTone> = { A: "lime", B: "periwinkle", C: "amber", D: "red" };

function Row({ row, kktp, error, disabled }: { row: GradeRow; kktp: number; error?: string; disabled: boolean }) {
  const [value, setValue] = useState(row.saved?.score ?? row.computed ?? "");
  const [description, setDescription] = useState(row.saved?.description ?? row.defaultDescription);
  const score = value === "" ? null : Number(value);
  const grade = score !== null && Number.isFinite(score) ? predicate(score, kktp) : null;

  function changeScore(next: string) {
    setValue(next);
    const n = Number(next);
    if (next !== "" && Number.isFinite(n)) setDescription((current) => describe(n, kktp, current));
  }
  const adjusted = row.saved && row.computed !== null && Math.abs(row.saved.score - row.computed) >= 0.1;
  return (
    <li className="px-5 py-4 sm:px-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-center gap-3 lg:w-56">
          <Avatar name={row.name} size="sm" />
          <span className="min-w-0">
            <span className="block wrap-break-word text-sm font-semibold">{row.name}</span>
            <span className="block text-xs text-ink-muted">NIS {row.nis ?? "-"}</span>
          </span>
        </div>
        <dl className="grid flex-1 grid-cols-4 gap-2 text-center">
          {row.components.map((c) => (
            <div key={c.label} className="rounded-xl bg-canvas px-1.5 py-1.5">
              <dt className="text-[10px] font-semibold text-ink-muted">{c.label}</dt>
              <dd className="font-display text-sm font-bold tabular-nums">{c.value === null ? "-" : formatDecimal(c.value)}</dd>
              {c.note && <dd className="text-[10px] text-tertiary-700">{c.note}</dd>}
            </div>
          ))}
        </dl>
        <div className="flex items-center gap-2 lg:w-60 lg:justify-end">
          <span className="text-xs text-ink-muted">
            Hitungan <span className="font-semibold text-ink">{row.computed === null ? "-" : formatDecimal(row.computed)}</span>
          </span>
          <span className="w-20">
            <input
              name={`score:${row.studentId}`}
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={value}
              disabled={disabled}
              onChange={(e) => changeScore(e.target.value)}
              aria-label={`Nilai akhir ${row.name}`}
              aria-invalid={error ? true : undefined}
              className={cn(FIELD_COMPACT, "font-display font-bold")}
            />
          </span>
          <Badge tone={grade ? PREDICATE_TONE[grade] : "slate"} className="w-8 justify-center">
            {grade ?? "-"}
          </Badge>
        </div>
      </div>
      <div className="mt-2 lg:pl-[15.75rem]">
        <input
          name={`desc:${row.studentId}`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={disabled}
          aria-label={`Deskripsi capaian ${row.name}`}
          className={FIELD_COMPACT}
        />
        {adjusted && <p className="mt-1 text-xs text-ink-muted">Nilai disesuaikan guru dari hitungan {formatDecimal(row.computed!)}.</p>}
        {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
      </div>
    </li>
  );
}

export function FinalGradeForm({ courseId, rows, kktp, finalized, disabled }: { courseId: string; rows: GradeRow[]; kktp: number; finalized: boolean; disabled: boolean }) {
  const [state, action, pending] = useActionState(saveFinalGrades, undefined);
  const errors = state?.errors ?? {};
  return (
    <form onSubmit={submitWith(action)} noValidate>
      <input type="hidden" name="courseId" value={courseId} />
      {(state?.message || state?.error) && (
        <div className="px-5 pb-2 sm:px-6">
          {state?.message && <Alert kind="success">{state.message}</Alert>}
          {state?.error && <Alert kind="error">{state.error}</Alert>}
        </div>
      )}
      <ol className="divide-y divide-line">
        {rows.map((row) => (
          <Row key={row.studentId} row={row} kktp={kktp} error={errors[row.studentId]} disabled={disabled} />
        ))}
      </ol>
      {!disabled && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4 sm:px-6">
          {!finalized && (
            <Button type="submit" name="intent" value="draft" variant="outline" disabled={pending}>
              <Save aria-hidden />
              Simpan draf
            </Button>
          )}
          <Button type="submit" name="intent" value="final" disabled={pending}>
            <CheckCheck aria-hidden />
            {pending ? "Menyimpan..." : finalized ? "Simpan perubahan" : "Finalisasi dan tampilkan ke siswa"}
          </Button>
          <p className="text-xs text-ink-muted">Predikat dihitung dari KKTP {kktp}. Setiap finalisasi dan perubahan tercatat di audit log.</p>
        </div>
      )}
    </form>
  );
}
