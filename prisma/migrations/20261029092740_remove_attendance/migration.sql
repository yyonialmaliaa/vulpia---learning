-- Presensi dipindah ke aplikasi absen sekolah; LMS memakai keaktifan dari tugas dan kuis
ALTER TYPE "ReportType" RENAME VALUE 'ATTENDANCE_RECAP' TO 'ACTIVITY_RECAP';

-- DropForeignKey
ALTER TABLE "AttendanceRecord" DROP CONSTRAINT "AttendanceRecord_sessionId_fkey";

-- DropForeignKey
ALTER TABLE "AttendanceRecord" DROP CONSTRAINT "AttendanceRecord_studentId_fkey";

-- DropForeignKey
ALTER TABLE "AttendanceSession" DROP CONSTRAINT "AttendanceSession_courseId_fkey";

-- DropForeignKey
ALTER TABLE "AttendanceSession" DROP CONSTRAINT "AttendanceSession_scheduleSlotId_fkey";

-- DropTable
DROP TABLE "AttendanceRecord";

-- DropTable
DROP TABLE "AttendanceSession";

-- DropEnum
DROP TYPE "AttendanceStatus";
