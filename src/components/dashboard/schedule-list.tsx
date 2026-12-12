import { MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { subjectStyle } from "@/lib/subjects";
import { CARD_TONES } from "@/lib/tones";
import { cn } from "@/lib/utils";

export type ScheduleEntry = {
  key: string;
  courseId?: string;
  code: string;
  startTime: string;
  endTime: string;
  title: string;
  subtitle: string;
  room: string | null;
  badge?: { label: string; tone: "lime" | "amber" | "violet" | "red" | "slate" };
};

const clock = (time: string) => time.replace(":", ".");

export function ScheduleList({ entries, live }: { entries: ScheduleEntry[]; live?: string }) {
  return (
    <ol className="grid gap-2.5 @2xl:grid-cols-2">
      {entries.map((entry) => {
        const tone = CARD_TONES[subjectStyle(entry.code).tone];
        const isLive = live !== undefined && entry.startTime <= live && live < entry.endTime;
        return (
          <li key={entry.key} className="flex gap-3">
            <div className="w-12 shrink-0 pt-2.5 text-right">
              <p className="font-display text-sm font-bold tabular-nums">{clock(entry.startTime)}</p>
              <p className="text-[11px] text-ink-muted tabular-nums">{clock(entry.endTime)}</p>
            </div>
            <div className={cn("relative min-w-0 flex-1 overflow-hidden rounded-2xl bg-canvas p-3 pl-4", isLive && "ring-2 ring-ink")}>
              <span className={cn("absolute inset-y-0 left-0 w-1", tone.accent)} aria-hidden />
              <p className="font-display text-sm leading-snug font-bold">{entry.title}</p>
              <p className="mt-0.5 wrap-break-word text-xs text-ink-muted">{entry.subtitle}</p>
              {(entry.room || isLive || entry.badge) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  {entry.room && (
                    <span className="flex items-center gap-1 text-xs text-ink-muted">
                      <MapPin className="size-3.5" aria-hidden />
                      {entry.room}
                    </span>
                  )}
                  {isLive ? <Badge tone="dark">Berlangsung</Badge> : entry.badge && <Badge tone={entry.badge.tone}>{entry.badge.label}</Badge>}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function currentClock(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(now);
}
