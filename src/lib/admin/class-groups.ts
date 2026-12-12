import { z } from "zod";
import { optionalText } from "@/lib/validation";

export const GRADE_LABEL: Record<number, string> = { 10: "X", 11: "XI", 12: "XII" };
export const GRADES = [10, 11, 12] as const;

/** Nama rombel berikutnya untuk tingkat dan jurusan, misalnya "XI PPLG 2" */
export function suggestClassName(gradeLevel: number, majorCode: string | undefined, existing: string[]) {
  const prefix = [GRADE_LABEL[gradeLevel], majorCode].filter(Boolean).join(" ");
  let n = 1;
  while (existing.includes(`${prefix} ${n}`)) n++;
  return `${prefix} ${n}`;
}

export const classGroupSchema = z.object({
  name: z.string().trim().min(2, "Isi nama rombel.").max(40, "Nama rombel terlalu panjang."),
  gradeLevel: z.coerce.number().refine((value) => GRADES.includes(value as 10 | 11 | 12), "Pilih tingkat."),
  majorId: optionalText(z.string()),
  room: optionalText(z.string().trim().max(40, "Nama ruang terlalu panjang.")),
  homeroomTeacherId: optionalText(z.string()),
});

export type ClassGroupField = "name" | "gradeLevel" | "majorId" | "room" | "homeroomTeacherId";
