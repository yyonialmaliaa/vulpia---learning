"use client";

import { Send } from "lucide-react";
import { useActionState, useState } from "react";
import { submitAssignment, type SubmitState } from "@/app/(app)/siswa/tugas/actions";
import { FilePicker, type UploadRules } from "@/components/courses/file-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Label, Textarea } from "@/components/ui/input";
import type { SubmissionType } from "@/generated/prisma/enums";
import { submitWith } from "@/lib/form-submit";

export function SubmissionForm({
  assignmentId,
  submissionType,
  uploadRules,
  resubmit,
}: {
  assignmentId: string;
  submissionType: SubmissionType;
  uploadRules: UploadRules;
  resubmit: boolean;
}) {
  const [round, setRound] = useState(0);
  const [state, action, pending] = useActionState(async (prev: SubmitState, formData: FormData) => {
    const result = await submitAssignment(prev, formData);
    if (result?.message) setRound((r) => r + 1);
    return result;
  }, undefined);
  const errors = state?.errors ?? {};

  return (
    <form key={round} onSubmit={submitWith(action)} className="space-y-4" noValidate>
      <input type="hidden" name="assignmentId" value={assignmentId} />
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {submissionType !== "FILE" && (
        <div>
          <Label htmlFor="textAnswer">Jawaban</Label>
          <Textarea id="textAnswer" name="textAnswer" rows={8} aria-invalid={errors.textAnswer ? true : undefined} aria-describedby="textAnswer-error" />
          <FieldError id="textAnswer-error" message={errors.textAnswer} />
        </div>
      )}
      {submissionType !== "TEXT" && (
        <div>
          <p className="mb-1.5 font-display text-sm font-semibold">File{submissionType === "FILE_OR_TEXT" && <span className="font-normal text-ink-muted"> (opsional kalau sudah menulis jawaban)</span>}</p>
          <FilePicker rules={uploadRules} error={errors.files} label="Pilih file hasil pekerjaanmu" />
        </div>
      )}
      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        <Send aria-hidden />
        {pending ? "Mengumpulkan..." : resubmit ? "Kumpulkan ulang" : "Kumpulkan tugas"}
      </Button>
    </form>
  );
}
