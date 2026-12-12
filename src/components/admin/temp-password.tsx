"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** Password sementara hanya tampil sekali, jadi sediakan tombol salin */
export function TempPassword({ login, password }: { login?: string; password: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(login ? `Username: ${login}\nPassword: ${password}` : password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-secondary-200">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
        {login && (
          <>
            <dt className="text-ink-muted">Username</dt>
            <dd className="wrap-anywhere font-semibold">{login}</dd>
          </>
        )}
        <dt className="text-ink-muted">Password</dt>
        <dd className="font-mono text-base font-bold">{password}</dd>
      </dl>
      <button
        type="button"
        onClick={copy}
        className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-secondary-200 px-3.5 py-2 font-display text-xs font-bold text-secondary-950 transition hover:bg-secondary-300"
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? "Tersalin" : "Salin data masuk"}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? "Data masuk tersalin" : ""}
      </span>
    </div>
  );
}
