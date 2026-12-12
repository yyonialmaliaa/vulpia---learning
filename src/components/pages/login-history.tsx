import { CircleCheck, CircleX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/datetime";
import { describeDevice } from "@/lib/user-agent";

const FAILURE_REASON: Record<string, string> = {
  invalid_credentials: "Password salah",
  inactive: "Akun nonaktif",
  rate_limited: "Diblokir sementara",
};

export type LoginEntry = { id: string; success: boolean; reason: string | null; ipAddress: string | null; userAgent: string | null; createdAt: Date };

export function LoginHistory({ logins }: { logins: LoginEntry[] }) {
  if (logins.length === 0) return <p className="text-sm text-ink-muted">Belum ada riwayat login.</p>;
  return (
    <ul className="divide-y divide-line">
      {logins.map((login) => (
        <li key={login.id} className="flex items-center gap-3 py-3">
          {login.success ? (
            <CircleCheck className="size-5 shrink-0 text-secondary-600" aria-hidden />
          ) : (
            <CircleX className="size-5 shrink-0 text-red-500" aria-hidden />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{describeDevice(login.userAgent)}</p>
            <p className="text-xs text-ink-muted">
              {formatDateTime(login.createdAt)}
              {login.ipAddress && ` · IP ${login.ipAddress}`}
            </p>
          </div>
          <Badge tone={login.success ? "lime" : "red"}>{login.success ? "Berhasil" : (FAILURE_REASON[login.reason ?? ""] ?? "Gagal")}</Badge>
        </li>
      ))}
    </ul>
  );
}
