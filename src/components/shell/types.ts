import type { Role } from "@/lib/auth/roles";

/** Data pengguna yang aman dikirim ke komponen klien */
export type ShellUser = {
  name: string;
  username: string;
  nomorInduk: string | null;
  roles: Role[];
  /** Guru yang menjadi wali kelas di tahun ajaran aktif */
  homeroom: boolean;
};
