import "server-only";
import { z } from "zod";
import { optionalText } from "@/lib/validation";

export const subjectSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,10}$/, "Kode 2 sampai 10 huruf atau angka, tanpa spasi."),
  name: z.string().trim().min(3, "Nama mapel minimal 3 huruf.").max(80, "Nama mapel terlalu panjang."),
  group: z.enum(["UMUM", "KEJURUAN", "MUATAN_LOKAL", "PILIHAN"], "Pilih kelompok mapel."),
  description: optionalText(z.string().trim().max(500, "Deskripsi maksimal 500 karakter.")),
  isActive: z.boolean(),
});

export type SubjectField = "code" | "name" | "group" | "description";

export const outcomeSchema = z.object({
  code: z.string().trim().min(1, "Isi kode TP.").max(20, "Kode terlalu panjang."),
  phase: optionalText(z.enum(["E", "F"])),
  description: z.string().trim().min(10, "Tulis tujuan pembelajaran minimal 10 huruf.").max(600, "Maksimal 600 karakter."),
});

export type OutcomeField = "code" | "phase" | "description";
