"use server";

import { compare, hash } from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signOut } from "@/auth";
import { writeAudit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/dal";
import { ACTIVE_ROLE_COOKIE, isRole, roleHome } from "@/lib/auth/roles";
import { prisma } from "@/lib/prisma";

export async function switchRole(formData: FormData) {
  const role = formData.get("role");
  const user = await requireUser();
  if (!isRole(role) || !user.roles.includes(role)) return;

  (await cookies()).set(ACTIVE_ROLE_COOKIE, role, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect(roleHome(role));
}

export async function logout() {
  await signOut({ redirectTo: "/login?keluar=1" });
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Masukkan password saat ini."),
    newPassword: z
      .string()
      .min(8, "Minimal 8 karakter.")
      .max(100, "Maksimal 100 karakter.")
      .regex(/[a-zA-Z]/, "Harus mengandung huruf.")
      .regex(/[0-9]/, "Harus mengandung angka."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi password belum sama.",
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ["newPassword"],
    message: "Password baru harus berbeda dari password lama.",
  });

type PasswordField = "currentPassword" | "newPassword" | "confirmPassword";
export type PasswordState = { errors?: Partial<Record<PasswordField, string>> } | undefined;

export async function changePassword(_: PasswordState, formData: FormData): Promise<PasswordState> {
  const user = await requireUser({ allowPasswordChange: true });

  const parsed = passwordSchema.safeParse({
    currentPassword: formData.get("currentPassword") ?? "",
    newPassword: formData.get("newPassword") ?? "",
    confirmPassword: formData.get("confirmPassword") ?? "",
  });
  if (!parsed.success) {
    const fieldErrors = z.flattenError(parsed.error).fieldErrors;
    return {
      errors: Object.fromEntries(Object.entries(fieldErrors).map(([field, messages]) => [field, messages?.[0]])),
    };
  }

  const record = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!record || !(await compare(parsed.data.currentPassword, record.passwordHash))) {
    return { errors: { currentPassword: "Password saat ini salah." } };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hash(parsed.data.newPassword, 10),
      mustChangePassword: false,
      sessionVersion: { increment: 1 },
    },
  });
  await writeAudit({
    actorId: user.id,
    action: "auth.password_change",
    entityType: "User",
    entityId: user.id,
    summary: `${user.name} mengganti password`,
  });

  // Semua sesi lama otomatis tidak berlaku karena sessionVersion naik
  await signOut({ redirectTo: "/login?password=diganti" });
}
