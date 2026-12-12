"use client";

import { KeyRound, Power, PowerOff } from "lucide-react";
import { useActionState } from "react";
import { resetUserPassword, setUserActive } from "@/app/(app)/admin/pengguna/actions";
import { TempPassword } from "@/components/admin/temp-password";
import { Alert } from "@/components/ui/alert";
import { ConfirmAction } from "@/components/ui/confirm-action";

export function AccountSecurity({ userId, name, isActive }: { userId: string; name: string; isActive: boolean }) {
  const [resetState, resetAction, resetting] = useActionState(resetUserPassword, undefined);
  const [activeState, activeAction, toggling] = useActionState(setUserActive, undefined);

  return (
    <div className="space-y-5">
      <section aria-labelledby="reset-title">
        <h3 id="reset-title" className="font-display text-sm font-bold">
          Reset password
        </h3>
        <p className="mt-1 text-sm text-ink-soft">
          Untuk pengguna yang lupa password. Sistem membuat password sementara, {name} keluar dari semua perangkat dan wajib menggantinya
          saat masuk.
        </p>
        <div className="mt-3">
          {resetState?.password ? (
            <div className="space-y-3">
              <Alert kind="success">Password baru sudah dibuat. Berikan ke pemilik akun, password ini hanya tampil sekali.</Alert>
              <TempPassword password={resetState.password} />
            </div>
          ) : (
            <form action={resetAction}>
              <input type="hidden" name="id" value={userId} />
              <ConfirmAction
                label="Reset password"
                confirmLabel="Ya, reset password"
                question={`Password lama ${name} tidak bisa dipakai lagi. Lanjutkan?`}
                icon={KeyRound}
                pending={resetting}
              />
            </form>
          )}
          {resetState?.error && (
            <Alert kind="error" className="mt-3">
              {resetState.error}
            </Alert>
          )}
        </div>
      </section>

      <section aria-labelledby="status-title" className="border-t border-line pt-5">
        <h3 id="status-title" className="font-display text-sm font-bold">
          {isActive ? "Nonaktifkan akun" : "Aktifkan lagi"}
        </h3>
        <p className="mt-1 text-sm text-ink-soft">
          {isActive
            ? "Akun nonaktif tidak bisa masuk, tapi semua data belajar dan nilainya tetap tersimpan."
            : "Akun ini sedang nonaktif. Aktifkan lagi kalau pemiliknya kembali memakai Vulpia."}
        </p>
        <form action={activeAction} className="mt-3">
          <input type="hidden" name="id" value={userId} />
          <input type="hidden" name="active" value={String(!isActive)} />
          <ConfirmAction
            key={String(isActive)}
            label={isActive ? "Nonaktifkan" : "Aktifkan akun"}
            confirmLabel={isActive ? "Ya, nonaktifkan" : "Ya, aktifkan"}
            question={isActive ? `${name} akan langsung keluar dari semua perangkat.` : `${name} bisa masuk lagi dengan password terakhirnya.`}
            icon={isActive ? PowerOff : Power}
            danger={isActive}
            pending={toggling}
          />
        </form>
        {activeState?.error && (
          <Alert kind="error" className="mt-3">
            {activeState.error}
          </Alert>
        )}
      </section>
    </div>
  );
}
