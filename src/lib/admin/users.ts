import "server-only";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { ROLE_ORDER, type Role } from "@/lib/auth/roles";
import { optionalText } from "@/lib/validation";

const WORDS = ["rubah", "pinus", "awan", "pelangi", "kenari", "melati", "samudra", "cemara", "lentera", "kenanga", "rajawali", "bintang"];

/** Mudah dibacakan ke pemilik akun, dan wajib diganti saat pertama masuk */
export function generateTempPassword() {
  return `${WORDS[randomInt(WORDS.length)]}${randomInt(100_000, 1_000_000)}`;
}

/** Username untuk masuk: huruf kecil, angka, titik, garis bawah, atau strip */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,40}$/, "Username 3 sampai 40 karakter: huruf kecil, angka, titik, garis bawah, atau strip.");

export const userSchema = z
  .object({
    name: z.string().trim().min(3, "Nama minimal 3 huruf.").max(100, "Nama terlalu panjang."),
    username: usernameSchema,
    nomorInduk: optionalText(
      z
        .string()
        .trim()
        .regex(/^[0-9A-Za-z.-]{4,30}$/, "Nomor induk 4 sampai 30 karakter, tanpa spasi."),
    ),
    roles: z.array(z.enum(ROLE_ORDER as [Role, ...Role[]])).min(1, "Pilih minimal satu peran."),
    gender: optionalText(z.enum(["LAKI_LAKI", "PEREMPUAN"])),
    phone: optionalText(z.string().trim().regex(/^[0-9+\s-]{8,20}$/, "Nomor HP 8 sampai 20 angka.")),
  })
  .refine((data) => !data.roles.includes("SISWA") || data.nomorInduk, {
    path: ["nomorInduk"],
    message: "NIS siswa wajib diisi.",
  })
  .refine((data) => !data.roles.includes("SISWA") || data.roles.length === 1, {
    path: ["roles"],
    message: "Peran Siswa tidak bisa digabung dengan peran staf.",
  });

export type UserInput = z.infer<typeof userSchema>;
export type UserField = "name" | "username" | "nomorInduk" | "roles" | "gender" | "phone";

export function readUserForm(formData: FormData) {
  return userSchema.safeParse({
    name: formData.get("name") ?? "",
    username: formData.get("username") ?? "",
    nomorInduk: formData.get("nomorInduk") ?? "",
    roles: formData.getAll("roles"),
    gender: formData.get("gender") ?? "",
    phone: formData.get("phone") ?? "",
  });
}

/** Status akun dalam satu label, urut dari yang paling perlu ditangani */
export function accountStatus(user: { isActive: boolean; mustChangePassword: boolean; lastLoginAt: Date | null }) {
  if (!user.isActive) return { label: "Nonaktif", tone: "slate" as const };
  if (user.lastLoginAt === null) return { label: "Belum pernah masuk", tone: "peach" as const };
  if (user.mustChangePassword) return { label: "Wajib ganti password", tone: "periwinkle" as const };
  return { label: "Aktif", tone: "lime" as const };
}
