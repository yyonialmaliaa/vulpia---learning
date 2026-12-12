# Vulpia Learning

LMS untuk sekolah dengan maskot Foxy. Satu aplikasi untuk lima peran: siswa, guru, kurikulum, kepala sekolah, dan admin. Satu akun bisa punya lebih dari satu peran (misalnya guru yang juga Waka Kurikulum) dan bisa berpindah tampilan tanpa logout.

Teknologi: Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS 4, Prisma 7 + Neon PostgreSQL, NextAuth v5 (login kredensial), Zod.

## Menjalankan di komputer sendiri

1. Pasang dependensi. Prisma Client ikut dibuat otomatis lewat `postinstall`.

   ```bash
   npm install
   ```

2. Isi `.env`:

   ```env
   # Neon direct (tanpa -pooler), dipakai Prisma CLI untuk migrate
   DATABASE_URL="postgresql://...@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
   # Neon pooled (host berakhiran -pooler), dipakai aplikasi saat berjalan
   DATABASE_URL_POOLED="postgresql://...@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require"
   # Rahasia sesi login, buat dengan: npx auth secret
   AUTH_SECRET="..."
   ```

3. Terapkan migrasi dan buat akun admin pertama:

   ```bash
   npm run db:deploy
   npm run db:seed
   ```

   Seed hanya membuat akun `admin` dan menampilkan password-nya sekali di terminal. Password itu wajib diganti saat pertama masuk. Seed menolak jalan kalau database sudah berisi data. `npm run db:reset` **menghapus semua data** lalu membuat ulang akun admin, jadi jangan dipakai di database yang sudah berisi data sekolah.

4. Jalankan:

   ```bash
   npm run dev
   ```

   Buka http://localhost:3000.

## Menyiapkan sekolah

Setelah masuk sebagai admin, ikuti daftar persiapan di dashboard admin: profil sekolah, jurusan, kurikulum, tahun ajaran, rombel, lalu akun guru dan siswa (bisa diimpor dari CSV). Setelah itu kurikulum mengisi mata pelajaran, struktur kurikulum, penugasan guru, dan jadwal.

Semua pengguna masuk dengan username dan password. Username siswa biasanya NIS, username guru dan staf ditentukan admin.

## Struktur singkat

```
prisma/
  schema.prisma        Schema lengkap semua modul (akun, periode, kurikulum, kelas, materi,
                       tugas, kuis, nilai, presensi, pengumuman, laporan, audit, kendala)
  seed.ts, seed-data.ts
src/
  proxy.ts             Cek cepat login dan area role (pengganti middleware di Next 16)
  auth.ts, auth.config.ts
  app/
    page.tsx           Landing page
    (auth)/            Login, ganti password wajib, akun belum lengkap
    (app)/<role>/      Area tiap role: dashboard, profil, notifikasi, dan menu lain
  components/          ui, shell (sidebar, navigasi bawah), charts, dashboard, landing
  lib/
    auth/dal.ts        Sumber kebenaran sesi dan role, dicek ke database di setiap request
    data/              Query dashboard per role
    navigation.ts      Menu tiap role
```

## Keamanan yang sudah berjalan

- Masuk dengan username dan password buatan admin. Password di-hash dengan bcrypt, dan login dikunci sementara setelah beberapa kali gagal (diatur di Pengaturan Sistem).
- Durasi sesi diatur di Pengaturan Sistem dan berlaku untuk semua sesi, termasuk yang sedang aktif.
- Setiap halaman dan server action memeriksa role lewat DAL, bukan hanya menyembunyikan menu. Proxy hanya melakukan cek awal dari cookie.
- Ganti password menaikkan `sessionVersion`, jadi semua sesi lama otomatis tidak berlaku. Akun yang dinonaktifkan langsung kehilangan akses.
- File unggahan dicek jenis dan isinya, lalu hanya bisa diunduh oleh yang berhak lewat `/api/files/[id]`.
- Riwayat login dan perubahan penting tercatat di `LoginEvent` dan `AuditLog`, bisa dilihat di menu Audit Log.

## Fitur per peran

- **Admin:** pengguna (satu per satu atau impor CSV), data siswa dan guru, rombel dan jurusan, tahun ajaran, pengaturan sistem, audit log, backup dan ekspor CSV, laporan kendala.
- **Kurikulum:** mata pelajaran, struktur kurikulum dan bobot nilai, penugasan guru, jadwal pelajaran dan jadwal ujian, kalender akademik, monitoring pembelajaran dan review modul ajar, laporan akademik.
- **Guru:** kelas, materi, tugas, kuis dan ujian dengan bank soal, nilai akhir, modul ajar, pengumuman kelas, jadwal mengajar, dan menu Wali Kelas dengan rapor untuk wali kelas.
- **Siswa:** kelas, materi, tugas, kuis dan ujian, nilai, jadwal, pengumuman.
- **Kepala sekolah:** monitoring akademik, persetujuan laporan, evaluasi guru, pengumuman sekolah.
- Semua peran selain admin bisa melapor kendala lewat menu akun.


## Cloudinary file storage

The application stores uploaded files in Cloudinary as authenticated assets. Neon stores file metadata and the stable `storageKey`; file bytes are served through the existing authenticated `/api/files/[id]` route.

Set these server-only environment variables in local development and the deployment environment:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

Never expose the API secret with a `NEXT_PUBLIC_` prefix or commit it to Git.

### One-time migration of existing local uploads

1. Keep the existing `storage/uploads` folder intact and make sure `DATABASE_URL_POOLED` points to the intended Neon production database.
2. Install dependencies (`npm install`; this also refreshes `package-lock.json` for the Cloudinary SDK dependency).
3. Configure the Cloudinary environment variables above.
4. Run `npm run storage:migrate-cloudinary` from the project root.
5. Review the migration summary. The script uploads each `StoredFile` found in Neon and verifies the downloaded bytes with SHA-256. It does not delete local files or modify database rows.
6. Only after the migration reports all expected files verified, deploy the Cloudinary storage driver and test upload, preview, download, and delete with permitted test records.
7. Keep the local upload folder and Neon backup branch until the production checks are complete.

The migration script is safe to re-run for the same storage keys; it overwrites the same Cloudinary public IDs and verifies each file again. Missing local files are reported and are not silently skipped as successful migrations.
