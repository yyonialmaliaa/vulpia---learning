import { Megaphone, Pencil, Pin } from "lucide-react";
import Link from "next/link";
import { DeleteAnnouncement } from "@/components/announcements/announcement-form";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { FeedItem } from "@/lib/announcements";
import { formatDateTime } from "@/lib/datetime";
import { AUDIENCE, audienceKey } from "@/lib/labels";
import { cn } from "@/lib/utils";

export function AnnouncementFeed({
  items,
  userId,
  manageAs,
  editHref,
  showAudience = false,
  emptyText = "Belum ada pengumuman.",
}: {
  items: FeedItem[];
  userId: string;
  manageAs?: "GURU" | "KEPALA_SEKOLAH";
  editHref?: (id: string) => string;
  showAudience?: boolean;
  emptyText?: string;
}) {
  if (items.length === 0) {
    return (
      <Card>
        <EmptyState title={emptyText} />
      </Card>
    );
  }
  return (
    <ol className="space-y-3">
      {items.map((item) => {
        const own = item.authorId === userId;
        return (
          <li key={item.id}>
            <article id={`p-${item.id}`} className="scroll-mt-28 rounded-2xl bg-white p-5 shadow-card target:ring-2 target:ring-primary-300 sm:p-6">
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-full",
                    item.scope === "COURSE" ? "bg-periwinkle-100 text-periwinkle-600" : "bg-secondary-300 text-secondary-950",
                  )}
                >
                  <Megaphone className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="font-display text-base font-bold">{item.title}</h2>
                    {item.isPinned && (
                      <Badge tone="violet">
                        <Pin aria-hidden />
                        Disematkan
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {item.course ? `${item.course.subject.name} ${item.course.classGroup.name}` : "Sekolah"} · {item.author.name} · {formatDateTime(item.publishedAt)}
                    {item.updatedAt.getTime() - item.publishedAt.getTime() > 60_000 && " · diubah"}
                  </p>
                  {showAudience && item.scope === "SCHOOL" && (
                    <Badge tone="outline" className="mt-2">
                      {AUDIENCE[audienceKey(item.audienceRoles)].label}
                    </Badge>
                  )}
                </div>
              </div>
              <p className="mt-4 text-[15px] leading-relaxed whitespace-pre-line text-ink">{item.content}</p>
              {manageAs && own && (
                <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-line pt-3">
                  {editHref && (
                    <Link href={editHref(item.id)} className="inline-flex h-9 items-center gap-2 rounded-full px-4 font-display text-sm font-semibold text-ink-soft hover:bg-primary-50 hover:text-primary-700">
                      <Pencil className="size-4" aria-hidden />
                      Ubah
                    </Link>
                  )}
                  <DeleteAnnouncement as={manageAs} announcementId={item.id} />
                </div>
              )}
            </article>
          </li>
        );
      })}
    </ol>
  );
}
