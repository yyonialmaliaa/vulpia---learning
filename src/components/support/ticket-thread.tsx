import { FileList } from "@/components/courses/file-list";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/datetime";
import { cn } from "@/lib/utils";

type Message = { id: string; body: string; at: Date; author: { name: string; admin: boolean } };

export function TicketThread({
  description,
  reporter,
  createdAt,
  files,
  replies,
}: {
  description: string;
  reporter: string;
  createdAt: Date;
  files: { id: string; originalName: string; size: number; mimeType: string }[];
  replies: Message[];
}) {
  const messages: Message[] = [{ id: "awal", body: description, at: createdAt, author: { name: reporter, admin: false } }, ...replies];
  return (
    <ol className="space-y-4">
      {messages.map((m, i) => (
        <li key={m.id} className={cn("flex gap-3", m.author.admin && "flex-row-reverse")}>
          <Avatar name={m.author.name} size="sm" />
          <div className={cn("min-w-0 max-w-[85%] rounded-xl p-4", m.author.admin ? "bg-primary-50" : "bg-canvas")}>
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
              <span className="font-semibold text-ink">{m.author.name}</span>
              {m.author.admin && <Badge tone="violet">Admin</Badge>}
              <span>{formatDateTime(m.at)}</span>
            </p>
            <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line">{m.body}</p>
            {i === 0 && files.length > 0 && (
              <div className="mt-3">
                <FileList files={files} />
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
