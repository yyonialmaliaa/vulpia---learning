import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";
import { downloadFromCloudinary, uploadToCloudinary } from "../src/lib/storage/cloudinary-client";

const connectionString = process.env.DATABASE_URL_POOLED;
if (!connectionString) throw new Error("DATABASE_URL_POOLED belum diatur.");

const adapter = new PrismaNeon({ connectionString });
const prisma = new PrismaClient({ adapter });
const root = path.resolve(process.env.UPLOAD_DIR ?? path.join(process.cwd(), "storage", "uploads"));
const hash = (value: Uint8Array) => createHash("sha256").update(value).digest("hex");

async function main() {
  const files = await prisma.storedFile.findMany({ select: { id: true, storageKey: true, originalName: true } });
  console.log(`Ditemukan ${files.length} metadata file di database.`);
  let migrated = 0;
  let missing = 0;

  for (const file of files) {
    const absolutePath = path.resolve(root, file.storageKey);
    if (!absolutePath.startsWith(root + path.sep)) throw new Error(`storageKey tidak valid: ${file.storageKey}`);

    let bytes: Buffer;
    try {
      bytes = await readFile(absolutePath);
    } catch {
      console.error(`TIDAK DITEMUKAN: ${file.storageKey} (${file.originalName})`);
      missing++;
      continue;
    }

    await uploadToCloudinary(file.storageKey, bytes);
    const remote = await downloadFromCloudinary(file.storageKey);
    if (!remote || remote.length !== bytes.length || hash(remote) !== hash(bytes)) {
      throw new Error(`Verifikasi gagal untuk ${file.storageKey}. File lokal tidak dihapus.`);
    }

    migrated++;
    console.log(`OK ${migrated}/${files.length}: ${file.storageKey}`);
  }

  console.log("\nRingkasan migrasi:");
  console.log(`Berhasil diunggah dan diverifikasi: ${migrated}`);
  console.log(`File lokal tidak ditemukan: ${missing}`);
  console.log("File lokal TIDAK dihapus. Hapus hanya setelah semua file diverifikasi dan aplikasi diuji.");
}

main().finally(async () => {
  await prisma.$disconnect();
});
