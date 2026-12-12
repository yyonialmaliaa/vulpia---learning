import { hashString } from "@/lib/utils";

export type Tone = "violet" | "lime" | "amber" | "peach" | "periwinkle" | "red" | "slate";

export const SOFT_TONES: Record<Tone, string> = {
  violet: "bg-primary-100 text-primary-800",
  lime: "bg-secondary-200 text-secondary-900",
  amber: "bg-tertiary-100 text-tertiary-800",
  peach: "bg-peach-100 text-tertiary-900",
  periwinkle: "bg-periwinkle-100 text-periwinkle-700",
  red: "bg-red-100 text-red-700",
  slate: "bg-slate-100 text-slate-700",
};

export const ICON_TONES: Record<Tone, string> = {
  violet: "bg-primary-100 text-primary-700",
  lime: "bg-secondary-200 text-secondary-800",
  amber: "bg-tertiary-100 text-tertiary-700",
  peach: "bg-peach-100 text-tertiary-800",
  periwinkle: "bg-periwinkle-100 text-periwinkle-600",
  red: "bg-red-100 text-red-600",
  slate: "bg-slate-100 text-slate-600",
};

/** Garis aksen tipis di tepi kartu */
export const ACCENT_TONES: Record<Tone, string> = {
  violet: "bg-primary-500",
  lime: "bg-secondary-400",
  amber: "bg-tertiary-500",
  peach: "bg-tertiary-700",
  periwinkle: "bg-periwinkle-400",
  red: "bg-red-500",
  slate: "bg-slate-400",
};

/** Track memakai langkah terang dari ramp yang sama dengan isinya */
export const METER_TONES: Record<Tone | "white" | "ink", [track: string, fill: string]> = {
  violet: ["bg-primary-100", "bg-primary-500"],
  lime: ["bg-secondary-100", "bg-secondary-500"],
  amber: ["bg-tertiary-100", "bg-tertiary-600"],
  peach: ["bg-peach-100", "bg-tertiary-700"],
  periwinkle: ["bg-periwinkle-100", "bg-periwinkle-500"],
  red: ["bg-red-100", "bg-red-500"],
  slate: ["bg-slate-200", "bg-slate-600"],
  white: ["bg-white/30", "bg-white"],
  ink: ["bg-white/50", "bg-ink"],
};

export type CardTone = "lime" | "violet" | "peach" | "periwinkle";

/** Empat keluarga warna untuk identitas mapel, dipakai sebagai aksen kecil di kartu putih */
export const CARD_TONES: Record<
  CardTone,
  { tile: string; accent: string; label: string; meter: Tone }
> = {
  lime: {
    tile: "bg-secondary-300 text-secondary-950",
    accent: "bg-secondary-400",
    label: "text-secondary-700",
    meter: "lime",
  },
  violet: {
    tile: "bg-primary-100 text-primary-700",
    accent: "bg-primary-500",
    label: "text-primary-600",
    meter: "violet",
  },
  peach: {
    tile: "bg-peach-200 text-tertiary-900",
    accent: "bg-tertiary-700",
    label: "text-tertiary-700",
    meter: "peach",
  },
  periwinkle: {
    tile: "bg-periwinkle-100 text-periwinkle-600",
    accent: "bg-periwinkle-400",
    label: "text-periwinkle-600",
    meter: "periwinkle",
  },
};

const CARD_TONE_ORDER: CardTone[] = ["lime", "violet", "peach", "periwinkle"];

export function toneFor(key: string): CardTone {
  return CARD_TONE_ORDER[hashString(key) % CARD_TONE_ORDER.length];
}
