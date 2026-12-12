"use client";

import { Send } from "lucide-react";
import { useActionState, useState } from "react";
import { saveMaterial } from "@/app/(app)/guru/kelas/actions";
import { FilePicker, type UploadRules } from "@/components/courses/file-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import type { MaterialType } from "@/generated/prisma/enums";
import { submitWith } from "@/lib/form-submit";
import { MATERIAL_TYPE } from "@/lib/materials";
import { cn } from "@/lib/utils";

export type MaterialDefaults = {
  id?: string;
  sectionId: string;
  title: string;
  type: MaterialType;
  description: string;
  url: string;
  allowDownload: boolean;
  published: boolean;
  files: { id: string; name: string; size: number }[];
};

export function MaterialForm({
  courseId,
  sections,
  defaults,
  uploadRules,
}: {
  courseId: string;
  sections: { id: string; title: string }[];
  defaults: MaterialDefaults;
  uploadRules: UploadRules;
}) {
  const [state, action, pending] = useActionState(saveMaterial, undefined);
  const [type, setType] = useState<MaterialType>(defaults.type);
  const rules = MATERIAL_TYPE[type];
  const errors = state?.errors ?? {};
  const invalid = (field: keyof typeof errors) => ({ "aria-invalid": errors[field] ? true : undefined, "aria-describedby": `${field}-error` });

  return (
    <form onSubmit={submitWith(action)} className="space-y-6" noValidate>
      <input type="hidden" name="courseId" value={courseId} />
      {defaults.id && <input type="hidden" name="materialId" value={defaults.id} />}
      {state?.error && <Alert kind="error">{state.error}</Alert>}

      <fieldset>
        <legend className="mb-2 font-display text-sm font-semibold">Jenis materi</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(Object.keys(MATERIAL_TYPE) as MaterialType[]).map((key) => {
            const meta = MATERIAL_TYPE[key];
            const checked = type === key;
            return (
              <label
                key={key}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-2xl p-3 ring-1 transition has-focus-visible:ring-2 has-focus-visible:ring-primary-400",
                  checked ? "bg-primary-50 ring-primary-300" : "bg-white ring-line hover:bg-canvas",
                )}
              >
                <input type="radio" name="type" value={key} checked={checked} onChange={() => setType(key)} className="sr-only" />
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", checked ? "bg-primary-500 text-white" : "bg-canvas text-ink-soft")}>
                  <meta.icon className="size-[18px]" aria-hidden />
                </span>
                <span className="font-display text-sm font-semibold">{meta.label}</span>
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-ink-muted">{rules.hint}</p>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div>
          <Label htmlFor="sectionId">Bab</Label>
          <Select id="sectionId" name="sectionId" defaultValue={defaults.sectionId} {...invalid("sectionId")}>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </Select>
          <FieldError id="sectionId-error" message={errors.sectionId} />
        </div>
        <div>
          <Label htmlFor="title">Judul</Label>
          <Input id="title" name="title" defaultValue={defaults.title} {...invalid("title")} />
          <FieldError id="title-error" message={errors.title} />
        </div>
      </div>

      <div>
        <Label htmlFor="description">{type === "TEXT" ? "Isi materi" : "Keterangan untuk siswa"}</Label>
        <Textarea
          id="description"
          name="description"
          rows={type === "TEXT" ? 14 : 4}
          defaultValue={defaults.description}
          placeholder={type === "TEXT" ? "Tulis penjelasan, contoh, dan poin penting. Pisahkan paragraf dengan baris kosong." : "Apa yang perlu siswa lakukan dengan materi ini?"}
          {...invalid("description")}
        />
        <FieldError id="description-error" message={errors.description} />
      </div>

      {rules.url && (
        <div>
          <Label htmlFor="url">{type === "VIDEO" ? "Tautan video" : "Alamat tautan"}</Label>
          <Input id="url" name="url" type="url" defaultValue={defaults.url} placeholder="https://" {...invalid("url")} />
          {type === "VIDEO" && <p className="mt-1.5 text-xs text-ink-muted">Tautan YouTube langsung diputar di halaman materi.</p>}
          <FieldError id="url-error" message={errors.url} />
        </div>
      )}

      {rules.file && (
        <fieldset className="rounded-2xl bg-canvas p-4 sm:p-5">
          <legend className="sr-only">File materi</legend>
          <p className="mb-3 font-display text-sm font-semibold">File</p>
          <FilePicker rules={uploadRules} existing={defaults.files} error={errors.files} />
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" name="allowDownload" defaultChecked={defaults.allowDownload} className="size-4 accent-primary-500" />
            Siswa boleh mengunduh file
          </label>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <Button type="submit" name="intent" value="publish" disabled={pending}>
          <Send aria-hidden />
          {pending ? "Menyimpan..." : defaults.published ? "Simpan dan tetap terbit" : "Terbitkan"}
        </Button>
        <Button type="submit" name="intent" value="draft" variant="outline" disabled={pending}>
          {defaults.published ? "Tarik jadi draf" : "Simpan draf"}
        </Button>
        <p className="text-xs text-ink-muted">Siswa mendapat notifikasi saat materi pertama kali terbit.</p>
      </div>
    </form>
  );
}
