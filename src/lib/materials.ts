import { AlignLeft, Dumbbell, FileText, Link2, Presentation, Video, type LucideIcon } from "lucide-react";
import type { MaterialType } from "@/generated/prisma/enums";

export const MATERIAL_TYPE: Record<MaterialType, { label: string; icon: LucideIcon; hint: string; file: boolean; url: boolean }> = {
  TEXT: { label: "Teks", icon: AlignLeft, hint: "Tulis ringkasan atau penjelasan langsung di sini.", file: false, url: false },
  DOCUMENT: { label: "Dokumen", icon: FileText, hint: "PDF atau Word, misalnya modul dan handout.", file: true, url: false },
  PRESENTATION: { label: "Presentasi", icon: Presentation, hint: "Slide dari pertemuan, PDF atau PowerPoint.", file: true, url: false },
  VIDEO: { label: "Video", icon: Video, hint: "Tautan YouTube atau file MP4.", file: true, url: true },
  LINK: { label: "Tautan", icon: Link2, hint: "Halaman web, dokumentasi, atau artikel.", file: false, url: true },
  PRACTICE: { label: "Latihan", icon: Dumbbell, hint: "Bahan praktik atau soal latihan mandiri.", file: true, url: false },
};

/** Alamat embed YouTube tanpa cookie pelacak, atau null kalau bukan tautan YouTube */
export function youtubeEmbed(url: string | null) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const id =
      host === "youtu.be"
        ? parsed.pathname.slice(1)
        : host === "youtube.com" || host === "m.youtube.com"
          ? (parsed.searchParams.get("v") ?? parsed.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)/)?.[1])
          : null;
    return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  } catch {
    return null;
  }
}
