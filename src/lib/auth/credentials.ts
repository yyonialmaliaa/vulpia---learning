import "server-only";
import { compare } from "bcryptjs";
import { CredentialsSignin } from "next-auth";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";

export class InvalidCredentials extends CredentialsSignin {
  code = "invalid";
}

export class InactiveAccount extends CredentialsSignin {
  code = "inactive";
}

export class TooManyAttempts extends CredentialsSignin {
  code = "rate_limited";
}

// Dipakai saat akun tidak ditemukan supaya waktu respons tetap sama
const DUMMY_HASH = "$2b$10$UWRAA6k19gAeabu1V84yQecDeFfa.DE.yY20BZdkl4RRg/0WkRIK2";
const MAX_FAILED_PER_IP = 30;

const credentialsSchema = z.object({
  identifier: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(200),
});

export async function verifyCredentials(credentials: Partial<Record<string, unknown>>, request: Request) {
  const parsed = credentialsSchema.safeParse(credentials);
  if (!parsed.success) throw new InvalidCredentials();

  const { identifier, password } = parsed.data;
  const key = identifier.toLowerCase();
  const ipAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;

  const logEvent = (success: boolean, userId: string | null, reason?: string) =>
    prisma.loginEvent.create({ data: { identifier: key, userId, success, reason, ipAddress, userAgent } });

  const { maxFailedAttempts, lockMinutes } = await getSetting("security.login");
  const since = new Date(Date.now() - lockMinutes * 60_000);
  const [failedForIdentifier, failedForIp] = await Promise.all([
    prisma.loginEvent.count({ where: { identifier: key, success: false, createdAt: { gte: since } } }),
    ipAddress ? prisma.loginEvent.count({ where: { ipAddress, success: false, createdAt: { gte: since } } }) : 0,
  ]);
  if (failedForIdentifier >= maxFailedAttempts || failedForIp >= MAX_FAILED_PER_IP) {
    await logEvent(false, null, "rate_limited");
    throw new TooManyAttempts();
  }

  const user = await prisma.user.findUnique({
    where: { username: key },
    select: { id: true, name: true, passwordHash: true, roles: true, isActive: true, sessionVersion: true },
  });
  const valid = await compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !valid) {
    await logEvent(false, user?.id ?? null, "invalid_credentials");
    throw new InvalidCredentials();
  }
  if (!user.isActive) {
    await logEvent(false, user.id, "inactive");
    throw new InactiveAccount();
  }

  await Promise.all([
    logEvent(true, user.id),
    prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
  ]);

  return { id: user.id, name: user.name, roles: user.roles, sessionVersion: user.sessionVersion };
}
