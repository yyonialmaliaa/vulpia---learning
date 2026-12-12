import { AlarmClock, CalendarClock } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { daysBetween, DAY_NAMES, dueLabel, formatTime, wibDate } from "@/lib/datetime";

/** Untuk kuis yang belum dibuka: jam buka bukan tenggat, jadi warnanya netral */
export function OpensBadge({ at, now = new Date() }: { at: Date; now?: Date }) {
  const diff = daysBetween(wibDate(now), wibDate(at));
  const when =
    diff === 0
      ? `hari ini ${formatTime(at)}`
      : diff === 1
        ? `besok ${formatTime(at)}`
        : diff < 7
          ? `${DAY_NAMES[wibDate(at).getUTCDay()]} ${formatTime(at)}`
          : `${diff} hari lagi`;
  return (
    <Badge tone="violet">
      <CalendarClock aria-hidden />
      Dibuka {when}
    </Badge>
  );
}

export function DueBadge({ at, now = new Date() }: { at: Date; now?: Date }) {
  const diff = daysBetween(wibDate(now), wibDate(at));
  const tone: BadgeTone = at < now || diff <= 0 ? "red" : diff <= 2 ? "amber" : "slate";
  return (
    <Badge tone={tone}>
      <AlarmClock aria-hidden />
      {dueLabel(at, now)}
    </Badge>
  );
}
