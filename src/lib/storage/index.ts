import "server-only";
import { randomUUID } from "node:crypto";
import { deleteFromCloudinary, downloadFromCloudinary, uploadToCloudinary } from "./cloudinary-client";

/** Penyimpanan file terpusat di Cloudinary; pemanggil tidak perlu mengetahui provider. */
export interface StorageDriver {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  remove(key: string): Promise<void>;
}

const cloudinaryDriver: StorageDriver = {
  put: uploadToCloudinary,
  get: downloadFromCloudinary,
  remove: deleteFromCloudinary,
};

export const storage: StorageDriver = cloudinaryDriver;

export function newStorageKey(extension: string) {
  const now = new Date();
  return `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${extension.toLowerCase()}`;
}
