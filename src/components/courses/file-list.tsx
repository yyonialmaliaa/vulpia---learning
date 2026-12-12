import { Download, FileText } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { formatBytes } from "@/lib/utils";

const VIEWABLE = new Set(["application/pdf", "image/png", "image/jpeg", "video/mp4"]);

export function FileList({ files, allowDownload = true }: { files: { id: string; originalName: string; size: number; mimeType: string }[]; allowDownload?: boolean }) {
  return (
    <ul className="space-y-2">
      {files.map((file) => (
        <li key={file.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas p-3.5">
          <FileText className="size-5 shrink-0 text-primary-600" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block wrap-anywhere text-sm font-semibold">{file.originalName}</span>
            <span className="text-xs text-ink-muted">{formatBytes(file.size)}</span>
          </span>
          <span className="flex shrink-0 gap-2">
            {VIEWABLE.has(file.mimeType) && (
              <ButtonLink href={`/api/files/${file.id}`} target="_blank" variant="outline" size="sm" prefetch={false}>
                Buka
              </ButtonLink>
            )}
            {allowDownload && (
              <ButtonLink href={`/api/files/${file.id}?unduh=1`} variant="secondary" size="sm" prefetch={false}>
                <Download aria-hidden />
                Unduh
              </ButtonLink>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
