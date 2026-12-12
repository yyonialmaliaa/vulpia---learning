import { z } from "zod";

/** Isian kosong dianggap tidak diisi */
export const optionalText = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? undefined : value), schema.optional());

/** Pesan error pertama per kolom, untuk ditampilkan di bawah isian */
export function fieldErrors<F extends string>(error: z.ZodError) {
  const errors = z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
  return Object.fromEntries(Object.entries(errors).map(([field, messages]) => [field, messages?.[0]])) as Partial<Record<F, string>>;
}
