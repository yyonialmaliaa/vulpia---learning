import {
  AlarmClock,
  Award,
  Bell,
  CalendarClock,
  ClipboardList,
  FileText,
  Megaphone,
  MessageSquareText,
  PenLine,
  type LucideIcon,
} from "lucide-react";
import type { NotificationType } from "@/generated/prisma/enums";
import type { Tone } from "@/lib/tones";

export const NOTIFICATION_STYLE: Record<NotificationType, { icon: LucideIcon; tone: Tone }> = {
  ANNOUNCEMENT: { icon: Megaphone, tone: "violet" },
  MATERIAL: { icon: FileText, tone: "lime" },
  ASSIGNMENT: { icon: ClipboardList, tone: "peach" },
  DEADLINE: { icon: AlarmClock, tone: "red" },
  GRADE: { icon: Award, tone: "lime" },
  EXAM: { icon: PenLine, tone: "periwinkle" },
  SCHEDULE: { icon: CalendarClock, tone: "amber" },
  EVALUATION: { icon: MessageSquareText, tone: "violet" },
  SYSTEM: { icon: Bell, tone: "slate" },
};
