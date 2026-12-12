"use client";

import { Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { deleteAnnouncement, saveAnnouncement } from "@/lib/announcement-actions";
import { AUDIENCE, type AudienceKey } from "@/lib/labels";
import { submitWith } from "@/lib/form-submit";

export type AnnouncementDefaults = { id?: string; title: string; content: string; courseId: string; audience: AudienceKey; isPinned: boolean };

export function AnnouncementForm({
  as,
  courses = [],
  defaults,
  cancelHref,
}: {
  as: "GURU" | "KEPALA_SEKOLAH";
  courses?: { id: string; label: string }[];
  defaults: AnnouncementDefaults;
  cancelHref?: string;
}) {
  const [state, action, pending] = useActionState(saveAnnouncement, undefined);
  const errors = state?.errors ?? {};
  const invalid = (field: keyof typeof errors) => ({ "aria-invalid": errors[field] ? true : undefined, "aria-describedby": `${field}-error` });

  return (
    <form onSubmit={submitWith(action)} className="space-y-5" noValidate>
      <input type="hidden" name="as" value={as} />
      {defaults.id && <input type="hidden" name="announcementId" value={defaults.id} />}
      {state?.error && <Alert kind="error">{state.error}</Alert>}

      {as === "GURU" ? (
        <div>
          <Label htmlFor="courseId">Untuk kelas</Label>
          <Select id="courseId" name="courseId" defaultValue={defaults.courseId} {...invalid("courseId")}>
            <option value="">Pilih kelas</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
          <FieldError id="courseId-error" message={errors.courseId} />
        </div>
      ) : (
        <fieldset aria-describedby="audience-error">
          <legend className="mb-2 font-display text-sm font-semibold">Untuk siapa</legend>
          <div className="grid gap-2">
            {(Object.keys(AUDIENCE) as AudienceKey[]).map((key) => (
              <label key={key} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-line transition has-checked:bg-primary-50 has-checked:ring-primary-300">
                <input type="radio" name="audience" value={key} defaultChecked={defaults.audience === key} className="size-4 accent-primary-500" />
                <span className="text-sm font-semibold">{AUDIENCE[key].label}</span>
              </label>
            ))}
          </div>
          <FieldError id="audience-error" message={errors.audience} />
        </fieldset>
      )}

      <div>
        <Label htmlFor="title">Judul</Label>
        <Input id="title" name="title" defaultValue={defaults.title} {...invalid("title")} />
        <FieldError id="title-error" message={errors.title} />
      </div>
      <div>
        <Label htmlFor="content">Isi pengumuman</Label>
        <Textarea id="content" name="content" rows={7} defaultValue={defaults.content} {...invalid("content")} />
        <FieldError id="content-error" message={errors.content} />
      </div>
      <label className="flex items-start gap-3 rounded-2xl bg-canvas p-3.5 text-sm">
        <input type="checkbox" name="isPinned" defaultChecked={defaults.isPinned} className="mt-0.5 size-4 accent-primary-500" />
        <span>
          <span className="block font-semibold">Sematkan di atas</span>
          <span className="text-ink-muted">Untuk informasi yang perlu terus terlihat, misalnya jadwal ujian.</span>
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          <Send aria-hidden />
          {pending ? "Menyimpan..." : defaults.id ? "Simpan perubahan" : "Umumkan"}
        </Button>
        {cancelHref && (
          <Link href={cancelHref} className="text-sm font-semibold text-ink-soft hover:text-ink">
            Batal
          </Link>
        )}
      </div>
      {!defaults.id && <p className="text-xs text-ink-muted">Penerima langsung mendapat notifikasi.</p>}
    </form>
  );
}

export function DeleteAnnouncement({ as, announcementId }: { as: "GURU" | "KEPALA_SEKOLAH"; announcementId: string }) {
  const [state, action, pending] = useActionState(deleteAnnouncement, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="as" value={as} />
      <input type="hidden" name="announcementId" value={announcementId} />
      <ConfirmAction label="Hapus" confirmLabel="Ya, hapus" question="Pengumuman dan notifikasinya dihapus." icon={Trash2} danger trigger="ghost" pending={pending} />
      {state?.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}
