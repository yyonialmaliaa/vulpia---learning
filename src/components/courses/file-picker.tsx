"use client";

import { FileUp, Paperclip } from "lucide-react";
import { useState } from "react";
import { FieldError } from "@/components/ui/input";
import { formatBytes } from "@/lib/utils";

export type UploadRules = { maxSizeMb: number; extensions: string[] };

/** Pilih file dari perangkat, dengan daftar file lama yang bisa ditandai untuk dihapus */
export function FilePicker({
  rules,
  existing = [],
  error,
  label = "Pilih file dari perangkat",
}: {
  rules: UploadRules;
  existing?: { id: string; name: string; size: number }[];
  error?: string;
  label?: string;
}) {
  const [picked, setPicked] = useState<File[]>([]);
  return (
    <div>
      {existing.length > 0 && (
        <ul className="mb-3 space-y-2">
          {existing.map((file) => (
            <li key={file.id} className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-2.5 text-sm">
              <Paperclip className="size-4 shrink-0 text-ink-muted" aria-hidden />
              <span className="min-w-0 flex-1 wrap-anywhere">{file.name}</span>
              <span className="shrink-0 text-xs text-ink-muted">{formatBytes(file.size)}</span>
              <label className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-red-600">
                <input type="checkbox" name="removeFileIds" value={file.id} className="size-4 accent-red-600" />
                Hapus
              </label>
            </li>
          ))}
        </ul>
      )}
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-primary-200 bg-white px-4 py-6 text-center transition hover:border-primary-400 has-focus-visible:border-primary-500">
        <FileUp className="size-6 text-primary-500" aria-hidden />
        <span className="font-display text-sm font-semibold">{picked.length ? `${picked.length} file dipilih` : label}</span>
        <span className="text-xs text-ink-muted">
          {rules.extensions.join(", ").toUpperCase()} · maks {rules.maxSizeMb} MB per file
        </span>
        <input
          name="files"
          type="file"
          multiple
          accept={rules.extensions.map((e) => `.${e}`).join(",")}
          onChange={(e) => setPicked(Array.from(e.target.files ?? []))}
          className="sr-only"
          aria-invalid={error ? true : undefined}
          aria-describedby="files-error"
        />
      </label>
      {picked.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-ink-soft">
          {picked.map((file) => (
            <li key={`${file.name}-${file.size}`}>
              {file.name} · {formatBytes(file.size)}
            </li>
          ))}
        </ul>
      )}
      <FieldError id="files-error" message={error} />
    </div>
  );
}
