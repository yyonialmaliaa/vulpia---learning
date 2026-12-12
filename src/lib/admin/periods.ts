import "server-only";
import { z } from "zod";

/** Kolom @db.Date disimpan sebagai tengah malam UTC */
export const parseDay = (value: string) => new Date(`${value}T00:00:00Z`);
export const dayInput = (date: Date) => date.toISOString().slice(0, 10);

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pilih tanggal.");

export const semesterDatesSchema = z
  .object({ startDate: day, endDate: day })
  .refine((data) => data.startDate < data.endDate, { path: ["endDate"], message: "Tanggal selesai harus setelah tanggal mulai." });

export const yearSchema = z
  .object({
    name: z
      .string()
      .trim()
      .regex(/^\d{4}\/\d{4}$/, "Tulis seperti 2027/2028.")
      .refine((name) => Number(name.slice(5)) === Number(name.slice(0, 4)) + 1, "Tahun kedua harus satu tahun setelah tahun pertama."),
    curriculumId: z.string().min(1, "Pilih kurikulum."),
    ganjilStart: day,
    ganjilEnd: day,
    genapStart: day,
    genapEnd: day,
  })
  .refine((d) => d.ganjilStart < d.ganjilEnd, { path: ["ganjilEnd"], message: "Semester ganjil harus selesai setelah mulai." })
  .refine((d) => d.ganjilEnd < d.genapStart, { path: ["genapStart"], message: "Semester genap mulai setelah semester ganjil selesai." })
  .refine((d) => d.genapStart < d.genapEnd, { path: ["genapEnd"], message: "Semester genap harus selesai setelah mulai." });

export type YearField = "name" | "curriculumId" | "ganjilStart" | "ganjilEnd" | "genapStart" | "genapEnd";
