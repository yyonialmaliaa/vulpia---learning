import { Megaphone, Pin } from "lucide-react";
import Link from "next/link";
import { timeAgo } from "@/lib/datetime";
import { cn } from "@/lib/utils";

export type AnnouncementEntry = {
  id: string;
  title: string;
  content: string;
  isPinned: boolean;
  publishedAt: Date;
  author: { name: string };
  course?: { subject: { name: string } } | null;
};

export function AnnouncementList({
  items,
  href,
  layout = "stack",
}: {
  items: AnnouncementEntry[];
  href: string;
  layout?: "stack" | "grid";
}) {
  return (
    <ul className={cn(layout === "grid" ? "grid grid-cols-1 gap-3 md:grid-cols-3" : "space-y-2.5")}>
      {items.map((item) => (
        <li key={item.id}>
          <Link href={`${href}#p-${item.id}`} className="flex h-full items-start gap-3 rounded-xl bg-canvas p-3.5 transition hover:bg-primary-50">
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-full",
                item.course ? "bg-periwinkle-100 text-periwinkle-600" : "bg-secondary-300 text-secondary-950",
              )}
            >
              <Megaphone className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="wrap-break-word font-display text-sm font-bold">{item.title}</span>
                {item.isPinned && <Pin className="size-3.5 shrink-0 text-primary-600" aria-label="Disematkan" />}
              </span>
              <span className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-soft">{item.content}</span>
              <span className="mt-1.5 block wrap-break-word text-[11px] text-ink-muted">
                {item.course ? item.course.subject.name : "Sekolah"} · {item.author.name} · {timeAgo(item.publishedAt)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
