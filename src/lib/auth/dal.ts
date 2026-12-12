import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getSetting } from "@/lib/settings";
import { ACTIVE_ROLE_COOKIE, isRole, sortRoles, type Role } from "@/lib/auth/roles";

export type CurrentUser = {
  id: string;
  name: string;
  username: string;
  nomorInduk: string | null;
  roles: Role[];
  avatarUrl: string | null;
  mustChangePassword: boolean;
  studentId: string | null;
  teacherId: string | null;
};

/**
 * Sumber kebenaran untuk sesi. Cookie hanya membawa id pengguna,
 * status aktif dan versi sesi selalu dicek ke database.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      username: true,
      nomorInduk: true,
      roles: true,
      avatarUrl: true,
      isActive: true,
      mustChangePassword: true,
      sessionVersion: true,
      student: { select: { id: true } },
      teacher: { select: { id: true } },
    },
  });
  if (!user || !user.isActive || user.sessionVersion !== session.sessionVersion) return null;
  const { sessionHours } = await getSetting("security.login");
  if (Date.now() - session.loginAt > sessionHours * 3_600_000) return null;

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    nomorInduk: user.nomorInduk,
    roles: sortRoles(user.roles),
    avatarUrl: user.avatarUrl,
    mustChangePassword: user.mustChangePassword,
    studentId: user.student?.id ?? null,
    teacherId: user.teacher?.id ?? null,
  };
});

export async function requireUser(options: { allowPasswordChange?: boolean } = {}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?sesi=berakhir");
  if (user.mustChangePassword && !options.allowPasswordChange) redirect("/ganti-password");
  return user;
}

export async function requireRole(role: Role) {
  const user = await requireUser();
  if (!user.roles.includes(role)) redirect("/dashboard");
  return user;
}

export async function requireStudent() {
  const user = await requireRole("SISWA");
  if (!user.studentId) redirect("/akun-belum-lengkap");
  return { ...user, studentId: user.studentId };
}

export async function requireTeacher() {
  const user = await requireRole("GURU");
  if (!user.teacherId) redirect("/akun-belum-lengkap");
  return { ...user, teacherId: user.teacherId };
}

/** Role yang terakhir dipilih lewat tombol ganti role, atau role utama */
export async function preferredRole(user: CurrentUser): Promise<Role | undefined> {
  const stored = (await cookies()).get(ACTIVE_ROLE_COOKIE)?.value;
  if (isRole(stored) && user.roles.includes(stored)) return stored;
  return user.roles[0];
}
