import "server-only";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@/generated/prisma/client";

// Runtime pakai koneksi pooled; Prisma CLI (migrate) pakai DATABASE_URL (direct) lewat prisma.config.ts
const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL_POOLED! });

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

// Cegah koneksi baru tiap hot reload di development
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
