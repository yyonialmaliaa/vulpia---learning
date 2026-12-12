"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { getSetting, type SettingValues } from "@/lib/settings";
import { MIME_TYPES } from "@/lib/storage/uploads";
import { fieldErrors, optionalText } from "@/lib/validation";

export type SettingsState = { errors?: Partial<Record<string, string>>; error?: string; message?: string } | undefined;

const profileSchema = z.object({
  name: z.string().trim().min(3, "Nama sekolah minimal 3 huruf.").max(120, "Nama terlalu panjang."),
  address: optionalText(z.string().trim().max(200, "Alamat terlalu panjang.")),
  phone: optionalText(z.string().trim().max(40, "Nomor terlalu panjang.")),
  email: optionalText(z.email("Format email belum benar.")),
});

const uploadSchema = z.object({
  maxSizeMb: z.coerce.number().int("Isi bilangan bulat.").min(1, "Minimal 1 MB.").max(20, "Maksimal 20 MB, batas kiriman server 25 MB."),
});

const securitySchema = z.object({
  maxFailedAttempts: z.coerce.number().int().min(3, "Minimal 3 kali.").max(10, "Maksimal 10 kali."),
  lockMinutes: z.coerce.number().int().min(5, "Minimal 5 menit.").max(120, "Maksimal 120 menit."),
  sessionHours: z.coerce.number().int().min(1, "Minimal 1 jam.").max(72, "Maksimal 72 jam."),
});

const SUMMARY: Record<keyof SettingValues, string> = {
  "school.profile": "Mengubah profil sekolah",
  "upload.limits": "Mengubah batas unggahan",
  "security.login": "Mengubah keamanan login",
};

async function store<K extends keyof SettingValues>(key: K, value: SettingValues[K], userId: string) {
  const before = await getSetting(key);
  await prisma.appSetting.upsert({
    where: { key },
    create: { key, value: value as Prisma.InputJsonValue, updatedById: userId },
    update: { value: value as Prisma.InputJsonValue, updatedById: userId },
  });
  await writeAudit({
    actorId: userId,
    actorRole: "ADMIN",
    action: "settings.update",
    entityType: "AppSetting",
    entityId: key,
    summary: SUMMARY[key],
    metadata: { before, after: value } as Prisma.InputJsonValue,
  });
  refresh();
}

export async function saveSettings(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireRole("ADMIN");
  const section = formData.get("section");
  const pick = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, formData.get(k) ?? ""]));

  if (section === "profile") {
    const parsed = profileSchema.safeParse(pick(["name", "address", "phone", "email"]));
    if (!parsed.success) return { errors: fieldErrors(parsed.error) };
    await store("school.profile", { name: parsed.data.name, address: parsed.data.address, phone: parsed.data.phone, email: parsed.data.email }, user.id);
    return { message: "Profil sekolah tersimpan." };
  }
  if (section === "upload") {
    const parsed = uploadSchema.safeParse(pick(["maxSizeMb"]));
    if (!parsed.success) return { errors: fieldErrors(parsed.error) };
    const extensions = formData.getAll("extensions").map(String).filter((e) => e in MIME_TYPES);
    if (extensions.length === 0) return { errors: { extensions: "Pilih minimal satu jenis file." } };
    await store("upload.limits", { maxSizeMb: parsed.data.maxSizeMb, allowedExtensions: extensions }, user.id);
    return { message: "Batas unggahan tersimpan dan langsung berlaku." };
  }
  if (section === "security") {
    const parsed = securitySchema.safeParse(pick(["maxFailedAttempts", "lockMinutes", "sessionHours"]));
    if (!parsed.success) return { errors: fieldErrors(parsed.error) };
    await store("security.login", parsed.data, user.id);
    return { message: "Keamanan login tersimpan. Durasi sesi berlaku untuk semua sesi, termasuk yang sedang aktif." };
  }
  return { error: "Bagian pengaturan tidak dikenal." };
}
