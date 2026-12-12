import "server-only";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";
import { newStorageKey, storage } from "@/lib/storage";

export const MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  mp4: "video/mp4",
  zip: "application/zip",
};

/** Tanda tangan byte awal tiap jenis file, supaya file yang namanya diganti tidak lolos */
const SIGNATURES: Record<string, (b: Uint8Array) => boolean> = {
  pdf: (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46,
  png: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  mp4: (b) => String.fromCharCode(b[4], b[5], b[6], b[7]) === "ftyp",
  zip: (b) => b[0] === 0x50 && b[1] === 0x4b,
  docx: (b) => b[0] === 0x50 && b[1] === 0x4b,
  pptx: (b) => b[0] === 0x50 && b[1] === 0x4b,
  xlsx: (b) => b[0] === 0x50 && b[1] === 0x4b,
};

export type UploadOwner = { materialId?: string; assignmentId?: string; submissionAttemptId?: string; teachingModuleId?: string; supportTicketId?: string };

/** Jenis yang tidak punya tanda tangan file di atas tidak pernah lolos validasi, jadi tidak ditawarkan */
export async function uploadRules() {
  const limits = await getSetting("upload.limits");
  return { maxSizeMb: limits.maxSizeMb, extensions: limits.allowedExtensions.map((e) => e.toLowerCase()).filter((e) => e in MIME_TYPES) };
}

/** File dari form yang benar-benar diisi (input file kosong tetap mengirim File berukuran 0) */
export function pickFiles(formData: FormData, field: string) {
  return formData.getAll(field).filter((value): value is File => value instanceof File && value.size > 0 && value.name !== "");
}

export async function validateUpload(file: File) {
  const rules = await uploadRules();
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!rules.extensions.includes(extension) || !MIME_TYPES[extension]) {
    return { error: `${file.name}: jenis file tidak diizinkan. Gunakan ${rules.extensions.join(", ")}.` } as const;
  }
  if (file.size > rules.maxSizeMb * 1024 * 1024) return { error: `${file.name}: ukurannya lebih dari ${rules.maxSizeMb} MB.` } as const;
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (SIGNATURES[extension] && !SIGNATURES[extension](head)) return { error: `${file.name}: isi file tidak sesuai dengan jenisnya.` } as const;
  return { extension, mimeType: MIME_TYPES[extension] } as const;
}

export async function validateUploads(files: File[], max = 5) {
  if (files.length > max) return `Maksimal ${max} file sekali unggah.`;
  for (const file of files) {
    const result = await validateUpload(file);
    if ("error" in result) return result.error;
  }
  return null;
}

/** Simpan file yang sudah lolos validasi, lalu catat di database */
export async function storeUploads(files: File[], uploadedById: string, owner: UploadOwner) {
  const stored: string[] = [];
  try {
    for (const file of files) {
      const checked = await validateUpload(file);
      if ("error" in checked) throw new Error(checked.error);
      const storageKey = newStorageKey(checked.extension);
      await storage.put(storageKey, new Uint8Array(await file.arrayBuffer()));
      stored.push(storageKey);
      await prisma.storedFile.create({
        data: { storageKey, originalName: file.name.slice(0, 200), mimeType: checked.mimeType, size: file.size, uploadedById, ...owner },
      });
    }
  } catch (error) {
    await Promise.all(stored.map((key) => storage.remove(key)));
    await prisma.storedFile.deleteMany({ where: { storageKey: { in: stored } } });
    throw error;
  }
}

/** Hapus baris file dan isinya di penyimpanan */
export async function removeStoredFiles(where: { id?: { in: string[] }; materialId?: string; assignmentId?: string; teachingModuleId?: string; supportTicketId?: string }) {
  const files = await prisma.storedFile.findMany({ where, select: { id: true, storageKey: true } });
  if (files.length === 0) return;
  // Hapus objek cloud terlebih dahulu. Jika Cloudinary gagal, metadata tetap ada
  // sehingga penghapusan dapat dicoba ulang dan tidak meninggalkan referensi hilang.
  await Promise.all(files.map((f) => storage.remove(f.storageKey)));
  await prisma.storedFile.deleteMany({ where: { id: { in: files.map((f) => f.id) } } });
}
