import "server-only";
import { z } from "zod";
import { optionalText } from "@/lib/validation";

const thisYear = new Date().getFullYear();

export const studentProfileSchema = z.object({
  nisn: optionalText(z.string().trim().regex(/^\d{10}$/, "NISN terdiri dari 10 angka.")),
  birthPlace: optionalText(z.string().trim().max(60, "Terlalu panjang.")),
  birthDate: optionalText(
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Pilih tanggal.")
      .refine((value) => value >= "1990-01-01" && value <= new Date().toISOString().slice(0, 10), "Tanggal lahir tidak masuk akal."),
  ),
  address: optionalText(z.string().trim().max(300, "Alamat maksimal 300 karakter.")),
  guardianName: optionalText(z.string().trim().max(100, "Terlalu panjang.")),
  guardianPhone: optionalText(z.string().trim().regex(/^[0-9+\s-]{8,20}$/, "Nomor HP 8 sampai 20 angka.")),
  entryYear: optionalText(z.coerce.number().int().min(2000, "Tahun tidak valid.").max(thisYear + 1, "Tahun tidak valid.")),
});

export type StudentProfileField = keyof z.infer<typeof studentProfileSchema>;

export const teacherProfileSchema = z.object({
  nuptk: optionalText(z.string().trim().regex(/^\d{16}$/, "NUPTK terdiri dari 16 angka.")),
  position: optionalText(z.string().trim().max(80, "Terlalu panjang.")),
  employmentStatus: optionalText(z.string().trim().max(40, "Terlalu panjang.")),
});

export type TeacherProfileField = keyof z.infer<typeof teacherProfileSchema>;
