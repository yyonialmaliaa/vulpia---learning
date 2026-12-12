"use client";

import { KeyRound, LockKeyhole } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, Label } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { changePassword } from "@/lib/auth/actions";

export function ChangePasswordForm({ submitLabel = "Simpan password baru" }: { submitLabel?: string }) {
  const [state, action, pending] = useActionState(changePassword, undefined);
  const errors = state?.errors ?? {};

  return (
    <form action={action} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="currentPassword">Password saat ini</Label>
        <PasswordInput
          id="currentPassword"
          name="currentPassword"
          icon={LockKeyhole}
          autoComplete="current-password"
          required
          aria-invalid={errors.currentPassword ? true : undefined}
          aria-describedby={errors.currentPassword ? "currentPassword-error" : undefined}
        />
        <FieldError id="currentPassword-error" message={errors.currentPassword} />
      </div>
      <div>
        <Label htmlFor="newPassword">Password baru</Label>
        <PasswordInput
          id="newPassword"
          name="newPassword"
          icon={KeyRound}
          autoComplete="new-password"
          required
          aria-invalid={errors.newPassword ? true : undefined}
          aria-describedby="newPassword-hint newPassword-error"
        />
        <p id="newPassword-hint" className="mt-1.5 text-xs text-ink-muted">
          Minimal 8 karakter, berisi huruf dan angka.
        </p>
        <FieldError id="newPassword-error" message={errors.newPassword} />
      </div>
      <div>
        <Label htmlFor="confirmPassword">Ulangi password baru</Label>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          icon={KeyRound}
          autoComplete="new-password"
          required
          aria-invalid={errors.confirmPassword ? true : undefined}
          aria-describedby={errors.confirmPassword ? "confirmPassword-error" : undefined}
        />
        <FieldError id="confirmPassword-error" message={errors.confirmPassword} />
      </div>
      <p className="text-xs text-ink-muted">Setelah password diganti, kamu akan keluar dari semua perangkat dan perlu masuk lagi.</p>
      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Menyimpan..." : submitLabel}
      </Button>
    </form>
  );
}
