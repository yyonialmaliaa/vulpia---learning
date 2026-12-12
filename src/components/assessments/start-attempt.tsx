"use client";

import { Play } from "lucide-react";
import { useActionState, useState } from "react";
import { startAttempt } from "@/app/(app)/siswa/ujian/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { submitWith } from "@/lib/form-submit";

export function StartAttempt({ assessmentId, minutes, retake }: { assessmentId: string; minutes: number; retake: boolean }) {
  const [state, action, pending] = useActionState(startAttempt, undefined);
  const [asking, setAsking] = useState(false);
  return (
    <form onSubmit={submitWith(action)} className="space-y-3">
      <input type="hidden" name="assessmentId" value={assessmentId} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {asking ? (
        <div className="rounded-2xl bg-canvas p-4">
          <p className="text-sm">
            Waktu {minutes} menit langsung berjalan begitu kamu mulai dan tidak berhenti walau halaman ditutup. Pastikan koneksimu stabil.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="submit" disabled={pending}>
              <Play aria-hidden />
              {pending ? "Menyiapkan soal..." : "Mulai sekarang"}
            </Button>
            <Button variant="ghost" onClick={() => setAsking(false)} disabled={pending}>
              Nanti dulu
            </Button>
          </div>
        </div>
      ) : (
        <Button onClick={() => setAsking(true)} className="w-full">
          <Play aria-hidden />
          {retake ? "Kerjakan lagi" : "Mulai mengerjakan"}
        </Button>
      )}
    </form>
  );
}
