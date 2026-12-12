"use client";

import { Copy } from "lucide-react";
import { useActionState, useState } from "react";
import { assignTeacher, copyAssignments } from "@/app/(app)/kurikulum/penugasan/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Select } from "@/components/ui/input";

export function TeacherPicker({
  semesterId,
  classGroupId,
  subjectId,
  subjectName,
  current,
  teachers,
}: {
  semesterId: string;
  classGroupId: string;
  subjectId: string;
  subjectName: string;
  current: string;
  teachers: { id: string; label: string }[];
}) {
  const [value, setValue] = useState(current);
  const [state, action, pending] = useActionState(assignTeacher, undefined);
  const changed = value !== current;

  return (
    <form action={action} className="w-full space-y-2 sm:w-80">
      <input type="hidden" name="semesterId" value={semesterId} />
      <input type="hidden" name="classGroupId" value={classGroupId} />
      <input type="hidden" name="subjectId" value={subjectId} />
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <Select name="teacherId" value={value} onChange={(e) => setValue(e.target.value)} aria-label={`Guru pengampu ${subjectName}`}>
            <option value="">Belum ada guru</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        </div>
        {changed && (
          <Button type="submit" size="field" variant="inverted" disabled={pending}>
            {pending ? "..." : "Simpan"}
          </Button>
        )}
      </div>
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}

export function CopyAssignments({ semesterId, sourceLabel, count }: { semesterId: string; sourceLabel: string; count: number }) {
  const [state, action, pending] = useActionState(copyAssignments, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="semesterId" value={semesterId} />
      <ConfirmAction
        label={`Salin ${count} penugasan dari ${sourceLabel}`}
        confirmLabel="Ya, salin"
        trigger="inverted"
        icon={Copy}
        pending={pending}
        question={`Guru yang sama akan mengajar mapel yang sama di rombel yang sama. Penugasan yang sudah ada tidak diubah.`}
      />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}
