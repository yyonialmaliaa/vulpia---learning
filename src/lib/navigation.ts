import {
  Activity,
  Award,
  BookMarked,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  Contact,
  DatabaseBackup,
  FileBarChart,
  FileText,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  PenLine,
  School,
  ScrollText,
  Settings,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ROLE_META, type Role } from "@/lib/auth/roles";

export type NavItem = {
  segment: string;
  label: string;
  icon: LucideIcon;
  description: string;
  /** Label pendek untuk navigasi bawah */
  short?: string;
  /** Tampil di navigasi bawah pada layar kecil */
  mobile?: boolean;
  /** Halaman sudah dibangun. Sisanya masih tahap berikutnya */
  ready?: boolean;
  /** Hanya untuk guru yang menjadi wali kelas di tahun ajaran aktif */
  homeroomOnly?: boolean;
};

const dashboard = (description: string): NavItem => ({
  segment: "dashboard",
  label: "Dashboard",
  icon: LayoutDashboard,
  description,
  short: "Beranda",
  mobile: true,
  ready: true,
});

export const NAVIGATION: Record<Role, NavItem[]> = {
  SISWA: [
    dashboard("Ringkasan aktivitas belajarmu hari ini."),
    { segment: "kelas", label: "Kelas Saya", short: "Kelas", icon: BookOpen, mobile: true, ready: true, description: "Semua mata pelajaran semester ini beserta guru pengampu dan progres belajarmu." },
    { segment: "materi", label: "Materi", icon: FileText, ready: true, description: "Materi per bab dan pertemuan. Tandai selesai dan lanjutkan dari materi terakhir." },
    { segment: "tugas", label: "Tugas", short: "Tugas", icon: ClipboardList, mobile: true, ready: true, description: "Tugas yang belum dikerjakan, sudah terkumpul, terlambat, dan sudah dinilai." },
    { segment: "ujian", label: "Kuis & Ujian", icon: PenLine, ready: true, description: "Kuis dan ujian yang sedang dibuka, akan datang, dan hasil pengerjaanmu." },
    { segment: "nilai", label: "Nilai Saya", icon: Award, ready: true, description: "Nilai tugas, kuis, ujian, dan umpan balik dari guru." },
    { segment: "jadwal", label: "Jadwal", short: "Jadwal", icon: CalendarDays, mobile: true, ready: true, description: "Jadwal pelajaran, ujian, dan agenda sekolah." },
    { segment: "pengumuman", label: "Pengumuman", icon: Megaphone, ready: true, description: "Pengumuman dari sekolah dan dari kelas yang kamu ikuti." },
  ],
  GURU: [
    dashboard("Ringkasan kelas, jadwal mengajar, dan pekerjaan yang perlu dinilai."),
    { segment: "kelas", label: "Kelas Saya", short: "Kelas", icon: BookOpen, mobile: true, ready: true, description: "Kelas yang kamu ampu sesuai penugasan dari kurikulum, beserta peserta dan modul ajar." },
    { segment: "jadwal", label: "Jadwal Mengajar", short: "Jadwal", icon: CalendarDays, mobile: true, ready: true, description: "Jadwal mengajar mingguan dan jadwal ujian kelas yang kamu ampu." },
    { segment: "materi", label: "Materi", icon: FileText, ready: true, description: "Unggah PDF, slide, video, tautan, dan bahan praktik per bab atau pertemuan." },
    { segment: "tugas", label: "Tugas", short: "Tugas", icon: ClipboardList, mobile: true, ready: true, description: "Buat tugas, atur tenggat, koreksi, dan beri nilai serta komentar." },
    { segment: "ujian", label: "Kuis & Ujian", icon: PenLine, ready: true, description: "Bank soal per mapel, kuis, dan ujian dengan penilaian otomatis untuk soal objektif." },
    { segment: "wali-kelas", label: "Wali Kelas", icon: Contact, homeroomOnly: true, ready: true, description: "Rombel perwalianmu: perkembangan siswa, kelengkapan nilai akhir tiap mapel, dan rapor." },
    { segment: "nilai", label: "Nilai", icon: Award, ready: true, description: "Rekap nilai siswa di kelas yang kamu ampu dan nilai akhir semester." },
    { segment: "pengumuman", label: "Pengumuman", icon: Megaphone, ready: true, description: "Pengumuman sekolah dan pengumuman untuk kelas yang kamu ampu." },
  ],
  ADMIN: [
    dashboard("Kondisi akun, data induk, dan kesehatan sistem."),
    { segment: "pengguna", label: "Pengguna", short: "Pengguna", icon: Users, mobile: true, ready: true, description: "Buat, ubah, nonaktifkan akun, reset password, dan atur role." },
    { segment: "siswa", label: "Data Siswa", icon: GraduationCap, ready: true, description: "Data induk siswa dan penempatan rombel." },
    { segment: "guru", label: "Data Guru", icon: Contact, ready: true, description: "Data induk guru dan tenaga kependidikan." },
    { segment: "rombel", label: "Kelas & Rombel", icon: School, ready: true, description: "Tingkat, jurusan, rombongan belajar, wali kelas, dan anggota rombel." },
    { segment: "tahun-ajaran", label: "Tahun Ajaran", icon: CalendarRange, ready: true, description: "Buka, aktifkan, dan arsipkan tahun ajaran serta semester." },
    { segment: "pengaturan", label: "Pengaturan Sistem", icon: Settings, ready: true, description: "Profil sekolah, batas unggahan, dan keamanan login." },
    { segment: "audit-log", label: "Audit Log", short: "Audit", icon: ScrollText, mobile: true, ready: true, description: "Riwayat perubahan data penting dan aktivitas login." },
    { segment: "backup", label: "Backup & Ekspor", icon: DatabaseBackup, ready: true, description: "Status backup database dan ekspor data sekolah." },
    { segment: "laporan-kendala", label: "Laporan Kendala", short: "Kendala", icon: LifeBuoy, mobile: true, ready: true, description: "Laporan masalah teknis dari pengguna." },
  ],
  KURIKULUM: [
    dashboard("Kelengkapan pembelajaran, jadwal, dan ketuntasan per kelas."),
    { segment: "struktur", label: "Struktur Kurikulum", icon: Layers, ready: true, description: "Mapel per tingkat dan jurusan, alokasi JP, dan KKTP." },
    { segment: "mapel", label: "Mata Pelajaran", icon: BookMarked, ready: true, description: "Daftar mata pelajaran dan tujuan pembelajaran." },
    { segment: "penugasan", label: "Kelas & Guru", icon: UserCog, ready: true, description: "Penugasan guru pengampu untuk setiap rombel dan mapel." },
    { segment: "jadwal", label: "Jadwal", short: "Jadwal", icon: CalendarClock, mobile: true, ready: true, description: "Jadwal pelajaran mingguan dan jadwal ujian, lengkap dengan pengecekan bentrok." },
    { segment: "kalender", label: "Kalender Akademik", icon: CalendarDays, ready: true, description: "Agenda, libur, ujian, dan periode penilaian." },
    { segment: "monitoring", label: "Monitoring Pembelajaran", short: "Pantau", icon: Activity, mobile: true, ready: true, description: "Kelengkapan modul ajar dan materi, keaktifan siswa, dan catatan evaluasi untuk guru." },
    { segment: "laporan", label: "Laporan", short: "Laporan", icon: FileBarChart, mobile: true, ready: true, description: "Rekap nilai, ketuntasan, keaktifan, dan laporan akademik." },
  ],
  KEPALA_SEKOLAH: [
    dashboard("Gambaran kondisi akademik sekolah."),
    { segment: "monitoring", label: "Monitoring Akademik", short: "Pantau", icon: Activity, mobile: true, ready: true, description: "Perkembangan nilai, keaktifan siswa, dan aktivitas kelas." },
    { segment: "laporan", label: "Laporan", short: "Laporan", icon: FileBarChart, mobile: true, ready: true, description: "Laporan akademik per semester dan tahun ajaran, termasuk persetujuan." },
    { segment: "evaluasi-guru", label: "Evaluasi Guru", short: "Evaluasi", icon: ClipboardCheck, mobile: true, ready: true, description: "Aktivitas mengajar dan catatan evaluasi untuk guru." },
    { segment: "pengumuman", label: "Pengumuman", icon: Megaphone, ready: true, description: "Pengumuman untuk seluruh warga sekolah." },
  ],
};

/** Tips singkat dari Foxy di sidebar, sesuai peran */
export const ROLE_TIPS: Record<Role, string> = {
  SISWA: "Tandai materi yang sudah selesai supaya progres belajarmu tercatat.",
  GURU: "Nilai pekerjaan siswa tidak lama setelah tenggat supaya mereka cepat tahu apa yang perlu diperbaiki.",
  KURIKULUM: "Cek bentrok jadwal dulu sebelum menerbitkan jadwal baru.",
  KEPALA_SEKOLAH: "Laporan dari kurikulum yang menunggu persetujuan ada di menu Laporan.",
  ADMIN: "Akun baru wajib mengganti password saat pertama kali masuk.",
};

export function visibleNav(role: Role, user: { homeroom: boolean }) {
  return NAVIGATION[role].filter((item) => !item.homeroomOnly || user.homeroom);
}

export function navHref(role: Role, segment: string) {
  return `/${ROLE_META[role].slug}/${segment}`;
}

export function findNavItem(role: Role, segment: string) {
  return NAVIGATION[role].find((item) => item.segment === segment);
}
