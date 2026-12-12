import { Foxy } from "@/components/brand/foxy";
import { cn } from "@/lib/utils";

export function TipCard({ title = "Tips dari Foxy", text, className }: { title?: string; text: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl bg-primary-50 p-4 ring-1 ring-primary-100", className)}>
      <Foxy variant="teach" alt="" sizes="64px" className="h-16 w-auto shrink-0" />
      <div className="min-w-0">
        <p className="font-display text-sm font-bold">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{text}</p>
      </div>
    </div>
  );
}
