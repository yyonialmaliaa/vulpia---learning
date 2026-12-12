"use client";

import { ArrowRightLeft, Search, Trash2, UserPlus } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import { addStudents, changeEnrollment, deleteClassGroup } from "@/app/(app)/admin/rombel/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function MemberActions({
  enrollmentId,
  studentName,
  destinations,
}: {
  enrollmentId: string;
  studentName: string;
  destinations: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(changeEnrollment, undefined);

  if (!open) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <ArrowRightLeft aria-hidden />
        Atur
        <span className="sr-only"> {studentName}</span>
      </Button>
    );
  }

  return (
    <div className="mt-2 w-full space-y-2 rounded-2xl bg-canvas p-3 text-left">
      {destinations.length > 0 && (
        <form action={action} className="flex flex-col gap-2 sm:flex-row">
          <input type="hidden" name="enrollmentId" value={enrollmentId} />
          <div className="min-w-0 flex-1">
            <Select name="target" aria-label={`Rombel tujuan untuk ${studentName}`} defaultValue={destinations[0].id}>
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  Pindah ke {d.name}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" size="field" variant="inverted" disabled={pending}>
            Pindahkan
          </Button>
        </form>
      )}
      <form action={action}>
        <input type="hidden" name="enrollmentId" value={enrollmentId} />
        <input type="hidden" name="target" value="keluar" />
        <ConfirmAction
          label="Keluarkan dari rombel"
          confirmLabel="Ya, keluarkan"
          question={`${studentName} tidak lagi melihat kelas dan jadwal rombel ini. Nilai dan tugas yang sudah ada tetap tersimpan.`}
          icon={Trash2}
          danger
          pending={pending}
        />
      </form>
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
        Tutup
      </Button>
    </div>
  );
}

type Candidate = { id: string; name: string; nis: string | null; previousClass: string | null; entryYear: number | null };

export function AddStudents({ classGroupId, className, candidates }: { classGroupId: string; className: string; candidates: Candidate[] }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof addStudents>>, formData: FormData) => {
    const result = await addStudents(prev, formData);
    if (!result?.error) setSelected(new Set());
    return result;
  }, undefined);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter((c) => [c.name, c.nis, c.previousClass].some((v) => v?.toLowerCase().includes(q)));
  }, [candidates, query]);

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allVisibleSelected = visible.length > 0 && visible.every((c) => selected.has(c.id));

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={classGroupId} />
      {[...selected].map((id) => (
        <input key={id} type="hidden" name="studentIds" value={id} />
      ))}
      {state?.message && <Alert kind="success">{state.message}</Alert>}
      {state?.error && <Alert kind="error">{state.error}</Alert>}

      {candidates.length === 0 ? (
        <p className="rounded-2xl bg-canvas p-4 text-sm text-ink-muted">Semua siswa aktif sudah punya rombel di tahun ajaran ini.</p>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="min-w-0 flex-1">
              <Input
                icon={Search}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama, NIS, atau rombel tahun lalu"
                aria-label="Cari siswa yang belum punya rombel"
              />
            </div>
            <Button
              variant="outline"
              size="field"
              onClick={() =>
                setSelected((current) => {
                  const next = new Set(current);
                  for (const c of visible) {
                    if (allVisibleSelected) next.delete(c.id);
                    else next.add(c.id);
                  }
                  return next;
                })
              }
            >
              {allVisibleSelected ? "Batal pilih yang tampil" : `Pilih ${visible.length} yang tampil`}
            </Button>
          </div>

          <ul className="max-h-80 space-y-1.5 overflow-y-auto pr-1" aria-label="Siswa yang belum punya rombel">
            {visible.map((c) => {
              const checked = selected.has(c.id);
              return (
                <li key={c.id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 ring-1 transition has-focus-visible:ring-2 has-focus-visible:ring-primary-400",
                      checked ? "bg-primary-50 ring-primary-200" : "bg-white ring-line hover:bg-canvas",
                    )}
                  >
                    <input type="checkbox" checked={checked} onChange={() => toggle(c.id)} className="size-4 accent-primary-500" />
                    <span className="min-w-0 flex-1">
                      <span className="block wrap-break-word text-sm font-semibold">{c.name}</span>
                      <span className="block wrap-break-word text-xs text-ink-muted">
                        {[c.nis && `NIS ${c.nis}`, c.previousClass ? `Tahun lalu ${c.previousClass}` : c.entryYear && `Angkatan ${c.entryYear}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
            {visible.length === 0 && <li className="p-3 text-sm text-ink-muted">Tidak ada yang cocok dengan pencarian.</li>}
          </ul>

          <Button type="submit" disabled={pending || selected.size === 0}>
            <UserPlus aria-hidden />
            {pending ? "Menambahkan..." : selected.size ? `Tambahkan ${selected.size} siswa ke ${className}` : "Pilih siswa dulu"}
          </Button>
        </>
      )}
    </form>
  );
}

export function DeleteClassGroup({ classGroupId, name }: { classGroupId: string; name: string }) {
  const [state, action, pending] = useActionState(deleteClassGroup, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={classGroupId} />
      <ConfirmAction label="Hapus rombel" confirmLabel="Ya, hapus" question={`Rombel ${name} akan dihapus permanen.`} icon={Trash2} danger pending={pending} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}
