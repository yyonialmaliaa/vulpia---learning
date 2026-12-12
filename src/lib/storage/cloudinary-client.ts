import { v2 as cloudinary } from "cloudinary";
import { Readable } from "node:stream";

export type CloudinaryResourceType = "image" | "video" | "raw";

function extensionOf(key: string) {
  const extension = key.split(".").pop()?.toLowerCase();
  if (!extension || !/^[a-z0-9]{1,10}$/.test(extension)) {
    throw new Error("Ekstensi storageKey tidak valid");
  }
  return extension;
}

function parseKey(key: string) {
  // storageKey dibuat oleh newStorageKey(): YYYY/MM/UUID.ext
  if (!/^\d{4}\/\d{2}\/[a-z0-9-]+\.[a-z0-9]{1,10}$/i.test(key)) {
    throw new Error("Kunci file tidak valid");
  }
  const extension = extensionOf(key);
  const resourceType: CloudinaryResourceType =
    ["png", "jpg", "jpeg"].includes(extension) ? "image" :
    extension === "mp4" ? "video" : "raw";
  const keyWithoutExtension = key.slice(0, -(extension.length + 1));
  const publicId = `vulpia-learning/${resourceType === "raw" ? key : keyWithoutExtension}`;
  return { extension, resourceType, publicId };
}

function configured() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Konfigurasi Cloudinary belum lengkap. Periksa CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan CLOUDINARY_API_SECRET.");
  }
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  return cloudinary;
}

export async function uploadToCloudinary(key: string, data: Uint8Array) {
  const client = configured();
  const { resourceType, publicId } = parseKey(key);
  await new Promise<void>((resolve, reject) => {
    const upload = client.uploader.upload_stream(
      {
        public_id: publicId,
        resource_type: resourceType,
        type: "authenticated",
        overwrite: true,
        unique_filename: false,
        use_filename: false,
      },
      (error) => error ? reject(error) : resolve(),
    );
    Readable.from([Buffer.from(data)]).pipe(upload);
  });
}

export async function downloadFromCloudinary(key: string): Promise<Buffer | null> {
  const client = configured();
  const { extension, resourceType, publicId } = parseKey(key);
  const url = client.utils.private_download_url(publicId, extension, {
    resource_type: resourceType,
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 60,
  });
  const response = await fetch(url, { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Cloudinary gagal mengambil file (HTTP ${response.status})`);
  return Buffer.from(await response.arrayBuffer());
}

export async function deleteFromCloudinary(key: string) {
  const client = configured();
  const { resourceType, publicId } = parseKey(key);
  const result = await client.uploader.destroy(publicId, {
    resource_type: resourceType,
    type: "authenticated",
    invalidate: true,
  });
  if (result.result !== "ok" && result.result !== "not found") {
    throw new Error(`Cloudinary gagal menghapus file: ${result.result}`);
  }
}
