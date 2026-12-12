import "server-only";
import { getActiveSemester } from "@/lib/data/period";
import { prisma } from "@/lib/prisma";

export type SetupStep = { key: string; title: string; hint: string; href: string; done: boolean; optional?: boolean };

/** Langkah menyiapkan sekolah dari database kosong, urut sesuai ketergantungannya */
export async function getAdminSetup(): Promise<SetupStep[]> {
  const [profile, majors, years, semester, teachers, curriculumStaff, students] = await Promise.all([
    prisma.appSetting.count({ where: { key: "school.profile" } }),
    prisma.major.count({ where: { isActive: true } }),
    prisma.academicYear.findFirst({ where: { status: { not: "ARCHIVED" } }, orderBy: { startDate: "desc" }, select: { id: true } }),
    getActiveSemester(),
    prisma.user.count({ where: { roles: { has: "GURU" }, isActive: true } }),
    prisma.user.count({ where: { roles: { has: "KURIKULUM" }, isActive: true } }),
    prisma.student.count({ where: { status: "AKTIF" } }),
  ]);
  const yearId = semester?.academicYearId ?? years?.id ?? "";
  const [groups, placed] = await Promise.all([
    prisma.classGroup.count({ where: { academicYearId: yearId } }),
    prisma.classEnrollment.count({ where: { academicYearId: yearId } }),
  ]);
  return [
    { key: "profil", title: "Isi profil sekolah", hint: "Nama sekolah tampil di semua halaman.", href: "/admin/pengaturan", done: profile > 0 },
    { key: "jurusan", title: "Tambah jurusan", hint: "Lewati kalau sekolah tidak memakai jurusan.", href: "/admin/rombel/jurusan", done: majors > 0, optional: true },
    { key: "tahun", title: "Buka tahun ajaran", hint: "Sekaligus memilih kurikulum yang dipakai.", href: years ? "/admin/tahun-ajaran" : "/admin/tahun-ajaran/baru", done: Boolean(years) },
    { key: "semester", title: "Aktifkan semester", hint: "Dashboard, kelas, dan jadwal mengikuti semester aktif.", href: "/admin/tahun-ajaran", done: Boolean(semester) },
    { key: "guru", title: "Buat akun guru", hint: "Satu per satu atau impor dari CSV.", href: "/admin/pengguna/impor?jenis=guru", done: teachers > 0 },
    { key: "kurikulum", title: "Tunjuk staf kurikulum", hint: "Beri peran Kurikulum ke guru yang mengurus mapel dan jadwal.", href: "/admin/pengguna?peran=guru", done: curriculumStaff > 0 },
    { key: "siswa", title: "Buat akun siswa", hint: "Impor dari CSV, username otomatis memakai NIS.", href: "/admin/pengguna/impor?jenis=siswa", done: students > 0 },
    { key: "rombel", title: "Buat rombel", hint: "Rombongan belajar untuk tahun ajaran ini.", href: "/admin/rombel/baru", done: groups > 0 },
    { key: "penempatan", title: "Masukkan siswa ke rombel", hint: "Siswa baru bisa melihat kelas setelah punya rombel.", href: "/admin/rombel", done: placed > 0 },
  ];
}

/** Langkah kurikulum setelah admin selesai: mapel, struktur, penugasan, jadwal */
export async function getCurriculumSetup(): Promise<SetupStep[]> {
  const semester = await getActiveSemester();
  const [subjects, structure, courses, slots] = await Promise.all([
    prisma.subject.count({ where: { isActive: true } }),
    prisma.curriculumSubject.count({ where: semester ? { curriculum: { academicYears: { some: { id: semester.academicYearId } } } } : {} }),
    prisma.course.count({ where: { semesterId: semester?.id ?? "" } }),
    prisma.scheduleSlot.count({ where: { course: { semesterId: semester?.id ?? "" } } }),
  ]);
  return [
    { key: "mapel", title: "Tambah mata pelajaran", hint: "Beserta tujuan pembelajarannya.", href: "/kurikulum/mapel/baru", done: subjects > 0 },
    { key: "struktur", title: "Susun struktur kurikulum", hint: "Mapel per tingkat dan jurusan, JP, dan KKTP.", href: "/kurikulum/struktur", done: structure > 0 },
    { key: "penugasan", title: "Tugaskan guru pengampu", hint: "Kelas mapel terbentuk dari penugasan ini.", href: "/kurikulum/penugasan", done: courses > 0 },
    { key: "jadwal", title: "Atur jadwal pelajaran", hint: "Jadwal mingguan tiap rombel.", href: "/kurikulum/jadwal", done: slots > 0 },
  ];
}
