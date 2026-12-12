"use server";

import { hash } from "bcryptjs";
import { refresh } from "next/cache";
import { importYear } from "@/lib/admin/import";
import { generateTempPassword, readUserForm, type UserField, type UserInput } from "@/lib/admin/users";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_META, sortRoles } from "@/lib/auth/roles";
import { prisma } from "@/lib/prisma";
import { fieldErrors } from "@/lib/validation";

export type UserFormState =
  | {
      errors?: Partial<Record<UserField, string>>;
      message?: string;
      saved?: boolean;
      created?: { id: string; name: string; login: string; password: string };
    }
  | undefined;

export type AccountActionState = { error?: string; password?: string; done?: boolean } | undefined;

async function duplicateErrors(data: UserInput, exceptId?: string) {
  const errors: Partial<Record<UserField, string>> = {};
  const [byUsername, byNomor] = await Promise.all([
    prisma.user.findFirst({ where: { username: data.username, id: { not: exceptId } }, select: { id: true } }),
    data.nomorInduk ? prisma.user.findFirst({ where: { nomorInduk: data.nomorInduk, id: { not: exceptId } }, select: { id: true } }) : null,
  ]);
  if (byUsername) errors.username = "Username ini sudah dipakai akun lain.";
  if (byNomor) errors.nomorInduk = "Nomor induk ini sudah dipakai akun lain.";
  return Object.keys(errors).length ? errors : null;
}

const roleList = (roles: UserInput["roles"]) => sortRoles(roles).map((role) => ROLE_META[role].label).join(", ");

export async function createUser(_: UserFormState, formData: FormData): Promise<UserFormState> {
  const admin = await requireRole("ADMIN");
  const parsed = readUserForm(formData);
  if (!parsed.success) return { errors: fieldErrors<UserField>(parsed.error) };
  const data = parsed.data;
  const duplicates = await duplicateErrors(data);
  if (duplicates) return { errors: duplicates };

  const year = data.roles.includes("SISWA") && formData.get("classGroupId") ? await importYear() : null;
  const group = year ? await prisma.classGroup.findFirst({ where: { id: String(formData.get("classGroupId")), academicYearId: year.id }, select: { id: true } }) : null;
  const password = generateTempPassword();
  const user = await prisma.user.create({
    data: {
      name: data.name,
      username: data.username,
      nomorInduk: data.nomorInduk ?? null,
      roles: sortRoles(data.roles),
      gender: data.gender ?? null,
      phone: data.phone ?? null,
      passwordHash: await hash(password, 10),
      mustChangePassword: true,
      student: data.roles.includes("SISWA")
        ? { create: { entryYear: new Date().getFullYear(), ...(group && year ? { enrollments: { create: { classGroupId: group.id, academicYearId: year.id } } } : {}) } }
        : undefined,
      teacher: data.roles.includes("GURU") ? { create: {} } : undefined,
    },
    select: { id: true, name: true },
  });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "user.create",
    entityType: "User",
    entityId: user.id,
    summary: `Membuat akun ${user.name} (${roleList(data.roles)})`,
  });

  return { created: { id: user.id, name: user.name, login: data.username, password } };
}

export async function updateUser(_: UserFormState, formData: FormData): Promise<UserFormState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const current = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, roles: true, student: { select: { id: true } }, teacher: { select: { id: true } } },
  });
  if (!current) return { message: "Akun tidak ditemukan. Mungkin sudah dihapus." };

  const parsed = readUserForm(formData);
  if (!parsed.success) return { errors: fieldErrors<UserField>(parsed.error) };
  const data = parsed.data;
  if (id === admin.id && !data.roles.includes("ADMIN")) {
    return { errors: { roles: "Kamu tidak bisa melepas peran Admin dari akunmu sendiri." } };
  }
  const duplicates = await duplicateErrors(data, id);
  if (duplicates) return { errors: duplicates };

  const roles = sortRoles(data.roles);
  const rolesChanged = roles.join() !== sortRoles(current.roles).join();
  await prisma.user.update({
    where: { id },
    data: {
      name: data.name,
      username: data.username,
      nomorInduk: data.nomorInduk ?? null,
      roles,
      gender: data.gender ?? null,
      phone: data.phone ?? null,
      // Role tersimpan di token login, jadi sesi lama diputus supaya role baru langsung dipakai
      sessionVersion: rolesChanged && id !== admin.id ? { increment: 1 } : undefined,
      student: roles.includes("SISWA") && !current.student ? { create: { entryYear: new Date().getFullYear() } } : undefined,
      teacher: roles.includes("GURU") && !current.teacher ? { create: {} } : undefined,
    },
  });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: rolesChanged ? "user.role_change" : "user.update",
    entityType: "User",
    entityId: id,
    summary: rolesChanged ? `Mengubah peran ${data.name} menjadi ${roleList(roles)}` : `Mengubah data akun ${data.name}`,
    metadata: rolesChanged ? { before: current.roles, after: roles } : undefined,
  });

  refresh();
  return {
    saved: true,
    message: rolesChanged
      ? id === admin.id
        ? "Tersimpan. Keluar lalu masuk lagi supaya peran barumu aktif."
        : "Tersimpan. Pengguna perlu masuk lagi supaya peran baru berlaku."
      : "Perubahan tersimpan.",
  };
}

export async function resetUserPassword(_: AccountActionState, formData: FormData): Promise<AccountActionState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  if (id === admin.id) return { error: "Untuk akunmu sendiri, ganti password lewat halaman Profil." };
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!user) return { error: "Akun tidak ditemukan." };

  const password = generateTempPassword();
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await hash(password, 10), mustChangePassword: true, sessionVersion: { increment: 1 } },
  });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "user.password_reset",
    entityType: "User",
    entityId: id,
    summary: `Mereset password ${user.name}`,
  });
  refresh();
  return { password };
}

export async function setUserActive(_: AccountActionState, formData: FormData): Promise<AccountActionState> {
  const admin = await requireRole("ADMIN");
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "true";
  if (id === admin.id) return { error: "Kamu tidak bisa menonaktifkan akunmu sendiri." };
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!user) return { error: "Akun tidak ditemukan." };

  await prisma.user.update({
    where: { id },
    data: { isActive: active, sessionVersion: active ? undefined : { increment: 1 } },
  });
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: active ? "user.activate" : "user.deactivate",
    entityType: "User",
    entityId: id,
    summary: `${active ? "Mengaktifkan" : "Menonaktifkan"} akun ${user.name}`,
  });
  refresh();
  return { done: true };
}
