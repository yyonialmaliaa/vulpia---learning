import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

export type SettingValues = {
  "school.profile": { name: string; address?: string; phone?: string; email?: string };
  "upload.limits": { maxSizeMb: number; allowedExtensions: string[] };
  "security.login": { maxFailedAttempts: number; lockMinutes: number; sessionHours: number };
};

const DEFAULTS: SettingValues = {
  "school.profile": { name: "Sekolah" },
  "upload.limits": { maxSizeMb: 20, allowedExtensions: ["pdf", "docx", "pptx", "png", "jpg", "mp4", "zip"] },
  "security.login": { maxFailedAttempts: 5, lockMinutes: 15, sessionHours: 12 },
};

const loadSettings = cache(async () => {
  const rows = await prisma.appSetting.findMany();
  return new Map(rows.map((row) => [row.key, row.value]));
});

export async function getSetting<K extends keyof SettingValues>(key: K): Promise<SettingValues[K]> {
  const stored = (await loadSettings()).get(key);
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return DEFAULTS[key];
  return { ...DEFAULTS[key], ...(stored as Partial<SettingValues[K]>) };
}
