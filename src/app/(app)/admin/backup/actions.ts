"use server";

import { refresh } from "next/cache";
import { writeAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/dal";
import { ROLE_META } from "@/lib/auth/roles";
import { toCsv } from "@/lib/csv";
import { getActiveSemester } from "@/lib/data/period";
import { GENDER_LABEL, STUDENT_STATUS } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { newStorageKey, storage } from "@/lib/storage";

export type ExportState = { error?: string; message?: string } | undefined;

const DATASETS = {
  pengguna: "Data pengguna",
  siswa: "Data siswa",
  guru: "Data guru",
  "nilai-akhir": "Nilai akhir semester aktif",
} as const;

async function build(dataset: keyof typeof DATASETS) {
  if (dataset === "pengguna") {
    const users = await prisma.user.findMany({ orderBy: { name: "asc" }, select: { name: true, username: true, nomorInduk: true, roles: true, isActive: true, lastLoginAt: true } });
    return toCsv(
      ["Nama", "Username", "Nomor induk", "Peran", "Status", "Login terakhir"],
      users.map((u) => [u.name, u.username, u.nomorInduk, u.roles.map((r) => ROLE_META[r].label).join(" + "), u.isActive ? "Aktif" : "Nonaktif", u.lastLoginAt?.toISOString() ?? ""]),
    );
  }
  if (dataset === "siswa") {
    const semester = await getActiveSemester();
    const students = await prisma.student.findMany({
      orderBy: { user: { name: "asc" } },
      select: {
        nisn: true,
        entryYear: true,
        status: true,
        user: { select: { name: true, nomorInduk: true, gender: true } },
        enrollments: { where: { academicYearId: semester?.academicYearId ?? "" }, select: { classGroup: { select: { name: true } } } },
      },
    });
    return toCsv(
      ["NIS", "NISN", "Nama", "Jenis kelamin", "Rombel", "Tahun masuk", "Status"],
      students.map((s) => [s.user.nomorInduk, s.nisn, s.user.name, s.user.gender ? GENDER_LABEL[s.user.gender] : "", s.enrollments[0]?.classGroup.name ?? "", s.entryYear, STUDENT_STATUS[s.status].label]),
    );
  }
  if (dataset === "guru") {
    const teachers = await prisma.teacher.findMany({
      orderBy: { user: { name: "asc" } },
      select: { nuptk: true, position: true, employmentStatus: true, user: { select: { name: true, username: true, nomorInduk: true, isActive: true } } },
    });
    return toCsv(
      ["Nama", "Username", "NIP", "NUPTK", "Jabatan", "Status kepegawaian", "Akun"],
      teachers.map((t) => [t.user.name, t.user.username, t.user.nomorInduk, t.nuptk, t.position, t.employmentStatus, t.user.isActive ? "Aktif" : "Nonaktif"]),
    );
  }
  const semester = await getActiveSemester();
  const grades = await prisma.finalGrade.findMany({
    where: { course: { semesterId: semester?.id ?? "" } },
    orderBy: [{ course: { classGroup: { name: "asc" } } }, { course: { subject: { name: "asc" } } }, { student: { user: { name: "asc" } } }],
    select: {
      score: true,
      predicate: true,
      status: true,
      description: true,
      course: { select: { subject: { select: { name: true } }, classGroup: { select: { name: true } } } },
      student: { select: { user: { select: { name: true, nomorInduk: true } } } },
    },
  });
  return toCsv(
    ["Rombel", "Mapel", "NIS", "Nama", "Nilai akhir", "Predikat", "Status", "Deskripsi"],
    grades.map((g) => [g.course.classGroup.name, g.course.subject.name, g.student.user.nomorInduk, g.student.user.name, g.score, g.predicate, g.status === "FINALIZED" ? "Final" : "Draf", g.description]),
  );
}

export async function exportData(_: ExportState, formData: FormData): Promise<ExportState> {
  const user = await requireRole("ADMIN");
  const dataset = String(formData.get("dataset") ?? "");
  if (!(dataset in DATASETS)) return { error: "Pilih data yang mau diekspor." };
  const key = dataset as keyof typeof DATASETS;
  const job = await prisma.dataExport.create({ data: { requestedById: user.id, scope: key }, select: { id: true } });
  try {
    const csv = await build(key);
    const bytes = new TextEncoder().encode(csv);
    const storageKey = newStorageKey("csv");
    await storage.put(storageKey, bytes);
    const stamp = new Date().toISOString().slice(0, 10);
    const file = await prisma.storedFile.create({
      data: { storageKey, originalName: `${key}-${stamp}.csv`, mimeType: "text/csv", size: bytes.byteLength, uploadedById: user.id },
      select: { id: true },
    });
    const rows = Math.max(0, csv.split("\r\n").length - 1);
    await prisma.dataExport.update({ where: { id: job.id }, data: { status: "COMPLETED", fileId: file.id, rowCount: rows, completedAt: new Date() } });
    await writeAudit({ actorId: user.id, actorRole: "ADMIN", action: "data.export", entityType: "DataExport", entityId: job.id, summary: `Mengekspor ${DATASETS[key].toLowerCase()} (${rows} baris)` });
    refresh();
    return { message: `${DATASETS[key]} siap diunduh, ${rows} baris.` };
  } catch {
    await prisma.dataExport.update({ where: { id: job.id }, data: { status: "FAILED", completedAt: new Date() } });
    refresh();
    return { error: "Ekspor gagal. Coba lagi beberapa saat lagi." };
  }
}
