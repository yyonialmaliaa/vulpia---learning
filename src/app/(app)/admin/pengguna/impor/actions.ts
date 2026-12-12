"use server";

import { hash } from "bcryptjs";
import { randomUUID } from "node:crypto";
import { checkImport, importYear, type ImportKind, type ImportRow } from "@/lib/admin/import";
import { generateTempPassword } from "@/lib/admin/users";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { sortRoles } from "@/lib/auth/roles";
import { prisma } from "@/lib/prisma";

export type CreatedAccount = { name: string; username: string; password: string; classGroup: string | null };
export type ImportState = { rows?: ImportRow[]; error?: string; created?: CreatedAccount[] } | undefined;

export async function importUsers(_: ImportState, formData: FormData): Promise<ImportState> {
  const admin = await requireRole("ADMIN");
  const kind: ImportKind = formData.get("kind") === "guru" ? "guru" : "siswa";
  const text = String(formData.get("csv") ?? "");
  if (!text.trim()) return { error: "Pilih file CSV dulu." };
  if (text.length > 500_000) return { error: "File terlalu besar. Pecah jadi beberapa file." };

  const checked = await checkImport(kind, text);
  if (checked.error) return { error: checked.error };
  const hasErrors = checked.rows.some((r) => r.errors.length);
  if (formData.get("intent") !== "import" || hasErrors) return { rows: checked.rows };

  const year = kind === "siswa" ? await importYear() : null;
  const entryYear = new Date().getFullYear();
  const created: CreatedAccount[] = [];
  const users = [];
  const students = [];
  const teachers = [];
  const enrollments = [];
  for (const row of checked.rows) {
    const password = generateTempPassword();
    const userId = randomUUID();
    // Password sementara wajib diganti saat pertama masuk, jadi cost bcrypt lebih ringan supaya impor ratusan akun tetap cepat
    users.push({ id: userId, name: row.name, username: row.username, nomorInduk: row.nomorInduk, gender: row.gender, roles: sortRoles(row.roles), passwordHash: await hash(password, 8), mustChangePassword: true });
    if (row.roles.includes("SISWA")) {
      const studentId = randomUUID();
      students.push({ id: studentId, userId, nisn: row.nisn, entryYear });
      if (row.classGroup && year) enrollments.push({ studentId, classGroupId: row.classGroup.id, academicYearId: year.id });
    }
    if (row.roles.includes("GURU")) teachers.push({ userId });
    created.push({ name: row.name, username: row.username, password, classGroup: row.classGroup?.name ?? null });
  }
  await prisma.$transaction([
    prisma.user.createMany({ data: users }),
    prisma.student.createMany({ data: students }),
    prisma.teacher.createMany({ data: teachers }),
    prisma.classEnrollment.createMany({ data: enrollments }),
  ]);
  await writeAudit({
    actorId: admin.id,
    actorRole: "ADMIN",
    action: "user.import",
    entityType: "User",
    summary: `Mengimpor ${created.length} akun ${kind === "siswa" ? "siswa" : "guru dan staf"}${enrollments.length ? `, ${enrollments.length} langsung masuk rombel` : ""}`,
  });
  return { created };
}
