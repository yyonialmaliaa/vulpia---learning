import "dotenv/config";
import { randomInt } from "node:crypto";
import { hash } from "bcryptjs";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";

/**
 * Seed awal untuk sekolah baru: hanya satu akun admin.
 * Data sekolah lain (tahun ajaran, jurusan, rombel, akun guru dan siswa) diisi lewat aplikasi.
 */
const prisma = new PrismaClient({
  adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL! }),
});

const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function strongPassword(length = 14) {
  return Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

async function truncateAll() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename::text AS tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
}

async function main() {
  const existing = await prisma.user.count();
  if (existing > 0) {
    if (!process.argv.includes("--reset")) {
      console.log("Database sudah berisi data, seed dilewati.");
      console.log("Untuk menghapus SEMUA data lalu mulai dari satu akun admin: npm run db:reset");
      return;
    }
    console.log("Menghapus semua data...");
    await truncateAll();
  }

  const password = strongPassword();
  await prisma.user.create({
    data: {
      name: "Administrator",
      username: "admin",
      roles: ["ADMIN"],
      passwordHash: await hash(password, 10),
      mustChangePassword: true,
    },
  });

  console.log("\nAkun admin siap. Password ini hanya tampil sekali dan wajib diganti saat pertama masuk.");
  console.log(`  Username  admin`);
  console.log(`  Password  ${password}\n`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
