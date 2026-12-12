export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function percent(part: number, total: number) {
  return total > 0 ? (part / total) * 100 : 0;
}

const numberFormat = new Intl.NumberFormat("id-ID");
const decimalFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

export function formatNumber(value: number) {
  return numberFormat.format(value);
}

export function formatDecimal(value: number) {
  return decimalFormat.format(value);
}

export function formatPercent(value: number) {
  return `${decimalFormat.format(value)}%`;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${decimalFormat.format(value)} ${units[unit]}`;
}

const TITLE_WORDS = new Set(["drs.", "dr.", "ir.", "hj.", "h."]);

/** Nama tanpa gelar, untuk sapaan dan inisial */
export function plainName(name: string) {
  const withoutDegree = name.split(",")[0];
  return withoutDegree
    .split(" ")
    .filter((word) => !TITLE_WORDS.has(word.toLowerCase()))
    .join(" ");
}

export function firstName(name: string) {
  return plainName(name).split(" ")[0];
}

export function initials(name: string) {
  const words = plainName(name).split(" ").filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

export function hashString(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i++) hash = (hash * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(hash);
}
