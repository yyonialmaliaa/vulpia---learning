"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Foxy } from "@/components/brand/foxy";
import { ScheduleList } from "@/components/dashboard/schedule-list";
import { Card } from "@/components/ui/card";
import type { DayMark, WeekDay } from "@/lib/data/week";
import { cn } from "@/lib/utils";

const MARK_COLOR: Record<DayMark, string> = {
  class: "bg-secondary-500",
  deadline: "bg-red-500",
  exam: "bg-primary-500",
};

const MARK_LABEL: Record<DayMark, string> = {
  class: "ada pelajaran",
  deadline: "ada tenggat",
  exam: "ada kuis atau ujian",
};

export function WeekSchedule({
  title,
  days,
  initial,
  monthLabel,
  live,
  href,
  emptyText = "Tidak ada jadwal di hari ini.",
}: {
  title: string;
  days: WeekDay[];
  initial: number;
  monthLabel: string;
  live?: string;
  href?: string;
  emptyText?: string;
}) {
  const [selected, setSelected] = useState(initial);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const panelId = useId();
  const day = days[selected];

  const onKeyDown = (event: KeyboardEvent) => {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (selected + delta + days.length) % days.length;
    setSelected(next);
    tabs.current[next]?.focus();
  };

  return (
    <Card className="@container">
      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold tracking-tight">{title}</h2>
        {href ? (
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-0.5 text-sm font-semibold whitespace-nowrap text-primary-600 hover:text-primary-700"
          >
            {monthLabel}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <span className="text-sm font-semibold text-primary-600">{monthLabel}</span>
        )}
      </div>

      <div role="tablist" aria-label="Pilih hari" onKeyDown={onKeyDown} className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {days.map((d, i) => {
          const active = i === selected;
          return (
            <button
              key={d.key}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={panelId}
              tabIndex={active ? 0 : -1}
              onClick={() => setSelected(i)}
              aria-label={`${d.short} ${d.date}${d.today ? ", hari ini" : ""}${d.holiday ? `, ${d.holiday}` : ""}${d.marks.length ? `, ${d.marks.map((m) => MARK_LABEL[m]).join(", ")}` : ""}`}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl py-2.5 transition",
                active ? "bg-ink text-white shadow-pop" : "bg-canvas text-ink hover:bg-primary-50",
                d.holiday && !active && "text-ink-muted",
              )}
            >
              <span className="flex h-1.5 items-center gap-0.5" aria-hidden>
                {d.marks.map((mark) => (
                  <span key={mark} className={cn("size-1.5 rounded-full", MARK_COLOR[mark])} />
                ))}
              </span>
              <span className={cn("text-[11px] font-medium", active ? "text-white/75" : "text-ink-muted")}>{d.short}</span>
              <span className={cn("font-display text-base leading-none font-bold", d.today && !active && "text-primary-600")}>{d.date}</span>
            </button>
          );
        })}
      </div>

      <div id={panelId} role="tabpanel" className="mt-5">
        {day.holiday ? (
          <div className="flex items-center gap-3 rounded-2xl bg-peach-100 p-4 text-sm">
            <Foxy variant="sleep" alt="" sizes="80px" className="h-12 w-auto shrink-0" />
            <span>
              <span className="block font-semibold">{day.holiday}</span>
              <span className="text-ink-soft">Tidak ada pelajaran reguler di hari ini.</span>
            </span>
          </div>
        ) : day.entries.length === 0 ? (
          <p className="rounded-2xl bg-canvas p-4 text-sm text-ink-muted">{emptyText}</p>
        ) : (
          <ScheduleList entries={day.entries} live={day.today ? live : undefined} />
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-muted" aria-hidden>
        {(Object.keys(MARK_COLOR) as DayMark[]).map((mark) => (
          <span key={mark} className="inline-flex items-center gap-1.5">
            <span className={cn("size-1.5 rounded-full", MARK_COLOR[mark])} />
            {MARK_LABEL[mark].replace("ada ", "")}
          </span>
        ))}
      </div>
    </Card>
  );
}
