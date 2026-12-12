import {
  BookMarked,
  BookOpen,
  Boxes,
  Code2,
  Cpu,
  Database,
  Dumbbell,
  Flag,
  GitBranch,
  HeartHandshake,
  Landmark,
  Languages,
  Lightbulb,
  Network,
  Palette,
  Server,
  Sigma,
  Smartphone,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import { toneFor, type CardTone } from "@/lib/tones";

/** Warna mengikuti mapel, bukan urutan tampil, jadi satu mapel selalu berwarna sama di semua halaman */
// Diatur supaya mapel yang berurutan di satu rombel tidak berwarna sama
const STYLES: Record<string, { icon: LucideIcon; tone: CardTone }> = {
  PABP: { icon: HeartHandshake, tone: "peach" },
  PP: { icon: Flag, tone: "lime" },
  BIND: { icon: BookOpen, tone: "periwinkle" },
  MTK: { icon: Sigma, tone: "violet" },
  BING: { icon: Languages, tone: "peach" },
  SEJ: { icon: Landmark, tone: "violet" },
  PJOK: { icon: Dumbbell, tone: "periwinkle" },
  INF: { icon: Cpu, tone: "periwinkle" },
  DDPPLG: { icon: GitBranch, tone: "lime" },
  PWEB: { icon: Code2, tone: "periwinkle" },
  BD: { icon: Database, tone: "lime" },
  PBO: { icon: Boxes, tone: "lime" },
  PPB: { icon: Smartphone, tone: "periwinkle" },
  PKK: { icon: Lightbulb, tone: "violet" },
  DDTJKT: { icon: Network, tone: "lime" },
  ASJ: { icon: Server, tone: "lime" },
  TJKN: { icon: Wifi, tone: "periwinkle" },
  DDDKV: { icon: Palette, tone: "lime" },
};

export function subjectStyle(code: string): { icon: LucideIcon; tone: CardTone } {
  return STYLES[code] ?? { icon: BookMarked, tone: toneFor(code) };
}
