/** Predikat dari KKTP: tiga interval sama besar di atas KKTP, D untuk di bawah KKTP */
export function predicate(score: number, kktp: number) {
  const step = (100 - kktp) / 3;
  if (score >= kktp + 2 * step) return "A";
  if (score >= kktp + step) return "B";
  if (score >= kktp) return "C";
  return "D";
}

export const PREDICATE_TEXT: Record<string, string> = {
  A: "Sangat baik. Sudah melampaui tujuan pembelajaran.",
  B: "Baik. Sudah mencapai tujuan pembelajaran dengan mantap.",
  C: "Cukup. Sudah mencapai KKTP, perlu penguatan di beberapa materi.",
  D: "Belum mencapai KKTP. Perlu remedial dan pendampingan.",
};

/** Deskripsi bawaan ikut predikat, deskripsi tulisan guru dibiarkan */
export function describe(score: number, kktp: number, current: string | null) {
  const auto = Object.values(PREDICATE_TEXT);
  return !current || auto.includes(current) ? PREDICATE_TEXT[predicate(score, kktp)] : current;
}
