"use client";

import { CircleCheck, Circle } from "lucide-react";
import { useActionState, useEffect } from "react";
import { recordMaterialVisit, setMaterialComplete } from "@/app/(app)/siswa/materi/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function RecordVisit({ materialId }: { materialId: string }) {
  useEffect(() => {
    void recordMaterialVisit(materialId);
  }, [materialId]);
  return null;
}

export function CompleteButton({ materialId, completed }: { materialId: string; completed: boolean }) {
  const [state, action, pending] = useActionState(setMaterialComplete, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="materialId" value={materialId} />
      <input type="hidden" name="complete" value={String(!completed)} />
      <Button type="submit" variant={completed ? "outline" : "lime"} disabled={pending} className="w-full">
        {completed ? <CircleCheck aria-hidden /> : <Circle aria-hidden />}
        {pending ? "Menyimpan..." : completed ? "Sudah selesai, batalkan" : "Tandai selesai"}
      </Button>
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}
