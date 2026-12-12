"use client";

import { Download, FileUp } from "lucide-react";
import { useActionState, useState } from "react";
import { importUsers } from "@/app/(app)/admin/pengguna/impor/actions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { submitWith } from "@/lib/form-submit";
import { cn } from "@/lib/utils";

const TEMPLATE = {
  siswa: "nis;nama;jenis_kelamin;nisn;rombel;username\n261001;Contoh Siswa Satu;L;0091234567;X PPLG 1;\n261002;Contoh Siswa Dua;P;;X PPLG 1;\n",
  guru: "nama;username;nip;jenis_kelamin;peran\nContoh Guru, S.Pd.;contoh.guru;198001012005011001;P;guru\nContoh Waka, S.Pd.;contoh.waka;;L;guru+kurikulum\n",
};

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([String.fromCharCode(0xfeff) + content], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const quote = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function ImportForm({ kind }: { kind: "siswa" | "guru" }) {
  const [state, action, pending] = useActionState(importUsers, undefined);
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [checkedText, setCheckedText] = useState("");
  // Pratinjau hanya berlaku untuk isi file yang terakhir diperiksa
  const rows = checkedText === text ? (state?.rows ?? []) : [];
  const invalid = rows.filter((r) => r.errors.length).length;

  if (state?.created) {
    const created = state.created;
    return (
      <div className="space-y-4">
        <Alert kind="success">
          {created.length} akun dibuat. Unduh daftar akunnya sekarang dan bagikan ke pemiliknya. Password sementara ini hanya tampil sekali dan wajib diganti saat pertama masuk.
        </Alert>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() =>
              download(
                `akun-${kind}-${new Date().toISOString().slice(0, 10)}.csv`,
                ["nama;username;password_sementara;rombel", ...created.map((c) => [c.name, c.username, c.password, c.classGroup ?? ""].map(quote).join(";"))].join("\n"),
              )
            }
          >
            <Download aria-hidden />
            Unduh daftar akun
          </Button>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Impor file lain
          </Button>
        </div>
        <ul className="divide-y divide-line rounded-xl ring-1 ring-line md:hidden">
          {created.map((c) => (
            <li key={c.username} className="px-3 py-2.5 text-sm">
              <p className="font-semibold wrap-break-word">{c.name}</p>
              <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                <dt className="text-ink-muted">Username</dt>
                <dd className="font-mono text-[13px] wrap-anywhere">{c.username}</dd>
                <dt className="text-ink-muted">Password</dt>
                <dd className="font-mono text-[13px] wrap-anywhere">{c.password}</dd>
                {kind === "siswa" && (
                  <>
                    <dt className="text-ink-muted">Rombel</dt>
                    <dd>{c.classGroup ?? "-"}</dd>
                  </>
                )}
              </dl>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-hidden rounded-xl ring-1 ring-line md:block">
          <table className="w-full text-sm">
            <thead className="bg-canvas text-left text-xs text-ink-muted">
              <tr>
                <th className="px-3 py-2 font-semibold">Nama</th>
                <th className="px-3 py-2 font-semibold">Username</th>
                <th className="px-3 py-2 font-semibold">Password sementara</th>
                {kind === "siswa" && <th className="px-3 py-2 font-semibold">Rombel</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {created.map((c) => (
                <tr key={c.username}>
                  <td className="px-3 py-2">{c.name}</td>
                  <td className="px-3 py-2 font-mono text-[13px]">{c.username}</td>
                  <td className="px-3 py-2 font-mono text-[13px]">{c.password}</td>
                  {kind === "siswa" && <td className="px-3 py-2">{c.classGroup ?? "-"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        setCheckedText(text);
        submitWith(action)(event);
      }}
      className="space-y-4"
      noValidate
    >
      <input type="hidden" name="kind" value={kind} />
      <textarea name="csv" value={text} readOnly hidden />
      {state?.error && checkedText === text && <Alert kind="error">{state.error}</Alert>}

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold ring-1 ring-slate-300 ring-inset hover:bg-slate-50 has-focus-visible:outline-2 has-focus-visible:outline-primary-500">
          <FileUp className="size-4" aria-hidden />
          {fileName ? "Ganti file" : "Pilih file CSV"}
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setFileName(file.name);
              setText(await file.text());
            }}
          />
        </label>
        {fileName && <span className="text-sm text-ink-soft">{fileName}</span>}
        <Button variant="ghost" size="sm" onClick={() => download(`template-${kind}.csv`, TEMPLATE[kind])}>
          <Download aria-hidden />
          Unduh template
        </Button>
      </div>

      {rows.length > 0 && (
        <>
          {invalid > 0 ? (
            <Alert kind="error">
              {invalid} dari {rows.length} baris perlu diperbaiki. Betulkan di file, lalu pilih file lagi.
            </Alert>
          ) : (
            <Alert kind="success">Semua {rows.length} baris siap diimpor.</Alert>
          )}
          <ul className="max-h-[28rem] divide-y divide-line overflow-y-auto rounded-xl ring-1 ring-line md:hidden">
            {rows.map((r) => (
              <li key={r.line} className={cn("px-3 py-2.5 text-sm", r.errors.length > 0 && "bg-red-50/60")}>
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 font-semibold wrap-break-word">
                    <span className="mr-1.5 text-xs font-normal text-ink-muted tabular-nums">#{r.line}</span>
                    {r.name || "-"}
                  </p>
                  {r.errors.length === 0 && <Badge tone="lime">Siap</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-ink-muted wrap-anywhere">
                  {[r.username || "-", r.nomorInduk, kind === "siswa" ? r.classGroup?.name : r.roles.map((x) => x.replace("_", " ").toLowerCase()).join(", ")]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {r.errors.length > 0 && <p className="mt-1 text-xs text-red-700">{r.errors.join(". ")}</p>}
              </li>
            ))}
          </ul>
          <div className="hidden max-h-[28rem] overflow-y-auto rounded-xl ring-1 ring-line md:block">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-canvas text-left text-xs text-ink-muted">
                <tr>
                  <th className="px-3 py-2 font-semibold">Baris</th>
                  <th className="px-3 py-2 font-semibold">Nama</th>
                  <th className="px-3 py-2 font-semibold">Username</th>
                  <th className="px-3 py-2 font-semibold">{kind === "siswa" ? "NIS" : "NIP"}</th>
                  <th className="px-3 py-2 font-semibold">{kind === "siswa" ? "Rombel" : "Peran"}</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.line} className={r.errors.length ? "bg-red-50/60" : undefined}>
                    <td className="px-3 py-2 text-ink-muted tabular-nums">{r.line}</td>
                    <td className="px-3 py-2">{r.name || "-"}</td>
                    <td className="px-3 py-2 font-mono text-[13px]">{r.username || "-"}</td>
                    <td className="px-3 py-2">{r.nomorInduk ?? "-"}</td>
                    <td className="px-3 py-2">{kind === "siswa" ? (r.classGroup?.name ?? "-") : r.roles.map((x) => x.replace("_", " ").toLowerCase()).join(", ")}</td>
                    <td className="px-3 py-2">{r.errors.length ? <span className="text-red-700">{r.errors.join(". ")}</span> : <Badge tone="lime">Siap</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <Button type="submit" name="intent" value="check" variant={rows.length && !invalid ? "outline" : "primary"} disabled={pending || !text}>
          {pending ? "Memeriksa..." : "Periksa file"}
        </Button>
        {rows.length > 0 && invalid === 0 && (
          <Button type="submit" name="intent" value="import" disabled={pending}>
            {pending ? "Membuat akun..." : `Impor ${rows.length} akun`}
          </Button>
        )}
      </div>
    </form>
  );
}
