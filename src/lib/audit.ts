import "server-only";
import { headers } from "next/headers";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { Role } from "@/lib/auth/roles";

type AuditEntry = {
  actorId: string | null;
  actorRole?: Role | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Prisma.InputJsonValue;
};

export async function writeAudit(entry: AuditEntry) {
  const ipAddress = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  await prisma.auditLog.create({ data: { ...entry, ipAddress } });
}
