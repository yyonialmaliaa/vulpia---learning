import type { Role } from "@/generated/prisma/enums";

export type { Role };

/** Urutan untuk memilih tampilan awal kalau pengguna punya lebih dari satu role */
export const ROLE_ORDER: Role[] = ["ADMIN", "KEPALA_SEKOLAH", "KURIKULUM", "GURU", "SISWA"];

export const ROLE_META: Record<Role, { label: string; slug: string; description: string }> = {
  ADMIN: { label: "Admin", slug: "admin", description: "Pengelolaan sistem" },
  KEPALA_SEKOLAH: { label: "Kepala Sekolah", slug: "kepala-sekolah", description: "Pengawasan akademik" },
  KURIKULUM: { label: "Kurikulum", slug: "kurikulum", description: "Pengendalian akademik" },
  GURU: { label: "Guru", slug: "guru", description: "Pengelolaan pembelajaran" },
  SISWA: { label: "Siswa", slug: "siswa", description: "Pembelajaran mandiri" },
};

export const ACTIVE_ROLE_COOKIE = "vl-role";

export function roleHome(role: Role) {
  return `/${ROLE_META[role].slug}/dashboard`;
}

export function roleBase(role: Role) {
  return `/${ROLE_META[role].slug}`;
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && value in ROLE_META;
}

export function sortRoles(roles: Role[]) {
  return [...roles].sort((a, b) => ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b));
}
