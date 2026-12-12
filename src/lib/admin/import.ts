import "server-only";
import type { Gender, Role } from "@/generated/prisma/enums";
import { usernameSchema } from "@/lib/admin/users";
import { parseCsv } from "@/lib/csv";
import { getActiveSemester } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";

export type ImportKind = "siswa" | "guru";

export const IMPORT_COLUMNS: Record<ImportKind, { required: string[]; optional: string[] }> = {
  siswa: { required: ["nis", "nama"], optional: ["jenis_kelamin", "nisn", "rombel", "username"] },
  guru: { required: ["nama", "username"], optional: ["nip", "jenis_kelamin", "peran"] },
};
export const MAX_IMPORT_ROWS = 1000;

export type ImportRow = {
  line: number;
  name: string;
  username: string;
  nomorInduk: string | null;
  nisn: string | null;
  gender: Gender | null;
  roles: Role[];
  classGroup: { id: string; name: string } | null;
  errors: string[];
};

const ROLE_WORDS: Record<string, Role> = { guru: "GURU", kurikulum: "KURIKULUM", "kepala sekolah": "KEPALA_SEKOLAH", kepsek: "KEPALA_SEKOLAH", admin: "ADMIN" };

function readGender(value: string): Gender | null | "invalid" {
  const v = value.toLowerCase();
  if (!v) return null;
  if (["l", "laki-laki", "laki laki", "pria"].includes(v)) return "LAKI_LAKI";
  if (["p", "perempuan", "wanita"].includes(v)) return "PEREMPUAN";
  return "invalid";
}

/** Tahun ajaran tujuan penempatan rombel: yang semesternya aktif, atau yang terbaru belum diarsipkan */
export async function importYear() {
  const semester = await getActiveSemester();
  if (semester) return { id: semester.academicYearId, name: semester.academicYear.name };
  return prisma.academicYear.findFirst({ where: { status: { not: "ARCHIVED" } }, orderBy: { startDate: "desc" }, select: { id: true, name: true } });
}

/** Baca dan periksa isi CSV tanpa menyimpan apa pun */
export async function checkImport(kind: ImportKind, text: string): Promise<{ rows: ImportRow[]; error?: string }> {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], error: "File kosong atau hanya berisi judul kolom." };
  const header = table[0].map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  const missing = IMPORT_COLUMNS[kind].required.filter((c) => !header.includes(c));
  if (missing.length) return { rows: [], error: `Kolom wajib belum ada: ${missing.join(", ")}. Pakai template supaya judul kolomnya sesuai.` };
  if (table.length - 1 > MAX_IMPORT_ROWS) return { rows: [], error: `Maksimal ${MAX_IMPORT_ROWS} baris sekali impor. Pecah filenya jadi beberapa bagian.` };

  const col = (cells: string[], name: string) => {
    const i = header.indexOf(name);
    return i >= 0 ? (cells[i] ?? "").trim() : "";
  };
  const year = kind === "siswa" ? await importYear() : null;
  const groups = year ? await prisma.classGroup.findMany({ where: { academicYearId: year.id }, select: { id: true, name: true } }) : [];
  const groupByName = new Map(groups.map((g) => [g.name.toLowerCase().replace(/\s+/g, " "), g]));

  const rows: ImportRow[] = table.slice(1).map((cells, i) => {
    const errors: string[] = [];
    const name = col(cells, "nama");
    if (name.length < 3) errors.push("Nama minimal 3 huruf");
    const nomorInduk = col(cells, kind === "siswa" ? "nis" : "nip") || null;
    if (kind === "siswa" && !nomorInduk) errors.push("NIS kosong");
    if (nomorInduk && !/^[0-9A-Za-z.-]{4,30}$/.test(nomorInduk)) errors.push("Nomor induk 4 sampai 30 karakter tanpa spasi");
    const rawUsername = col(cells, "username") || (kind === "siswa" ? (nomorInduk ?? "") : "");
    const username = usernameSchema.safeParse(rawUsername);
    if (!username.success) errors.push(rawUsername ? "Username hanya boleh huruf kecil, angka, titik, garis bawah, atau strip" : "Username kosong");
    const gender = readGender(col(cells, "jenis_kelamin"));
    if (gender === "invalid") errors.push("Jenis kelamin isi L atau P");
    const nisn = kind === "siswa" ? col(cells, "nisn") || null : null;
    if (nisn && !/^\d{10}$/.test(nisn)) errors.push("NISN harus 10 angka");

    let roles: Role[] = kind === "siswa" ? ["SISWA"] : ["GURU"];
    if (kind === "guru" && col(cells, "peran")) {
      const words = col(cells, "peran").toLowerCase().split(/[+,/]/).map((w) => w.trim()).filter(Boolean);
      const unknown = words.filter((w) => !ROLE_WORDS[w]);
      if (unknown.length) errors.push(`Peran tidak dikenal: ${unknown.join(", ")}`);
      roles = [...new Set(words.map((w) => ROLE_WORDS[w]).filter(Boolean))];
      if (roles.length === 0) roles = ["GURU"];
    }

    let classGroup: ImportRow["classGroup"] = null;
    const groupName = kind === "siswa" ? col(cells, "rombel") : "";
    if (groupName) {
      classGroup = groupByName.get(groupName.toLowerCase().replace(/\s+/g, " ")) ?? null;
      if (!classGroup) errors.push(year ? `Rombel ${groupName} tidak ada di tahun ajaran ${year.name}` : "Belum ada tahun ajaran untuk menempatkan rombel");
    }
    return { line: i + 2, name, username: username.success ? username.data : rawUsername, nomorInduk, nisn, gender: gender === "invalid" ? null : gender, roles, classGroup, errors };
  });

  const seen = (pick: (r: ImportRow) => string | null, label: string) => {
    const counts = new Map<string, number>();
    for (const r of rows) {
      const key = pick(r)?.toLowerCase();
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const r of rows) {
      const key = pick(r)?.toLowerCase();
      if (key && counts.get(key)! > 1) r.errors.push(`${label} dobel di file`);
    }
  };
  seen((r) => r.username, "Username");
  seen((r) => r.nomorInduk, kind === "siswa" ? "NIS" : "NIP");
  seen((r) => r.nisn, "NISN");

  const [byUsername, byNomor, byNisn] = await Promise.all([
    prisma.user.findMany({ where: { username: { in: rows.map((r) => r.username) } }, select: { username: true } }),
    prisma.user.findMany({ where: { nomorInduk: { in: rows.flatMap((r) => (r.nomorInduk ? [r.nomorInduk] : [])) } }, select: { nomorInduk: true } }),
    prisma.student.findMany({ where: { nisn: { in: rows.flatMap((r) => (r.nisn ? [r.nisn] : [])) } }, select: { nisn: true } }),
  ]);
  const takenUsername = new Set(byUsername.map((u) => u.username));
  const takenNomor = new Set(byNomor.map((u) => u.nomorInduk));
  const takenNisn = new Set(byNisn.map((s) => s.nisn));
  for (const r of rows) {
    if (takenUsername.has(r.username)) r.errors.push("Username sudah dipakai akun lain");
    if (r.nomorInduk && takenNomor.has(r.nomorInduk)) r.errors.push(`${kind === "siswa" ? "NIS" : "NIP"} sudah terdaftar`);
    if (r.nisn && takenNisn.has(r.nisn)) r.errors.push("NISN sudah terdaftar");
  }
  return { rows };
}
