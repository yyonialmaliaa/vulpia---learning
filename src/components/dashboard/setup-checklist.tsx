import { Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Meter } from "@/components/ui/meter";
import type { SetupStep } from "@/lib/data/setup";
import { cn } from "@/lib/utils";

/** Daftar persiapan. Hilang sendiri kalau semua langkah wajib sudah selesai. */
export function SetupChecklist({ title, description, steps }: { title: string; description: string; steps: SetupStep[] }) {
  const required = steps.filter((s) => !s.optional);
  if (required.every((s) => s.done)) return null;
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done && !s.optional) ?? steps.find((s) => !s.done);
  return (
    <section aria-labelledby="persiapan" className="rounded-2xl bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="persiapan" className="font-display text-lg font-bold">
            {title}
          </h2>
          <p className="text-sm text-ink-soft">{description}</p>
        </div>
        <p className="text-sm font-semibold text-ink-soft">
          {done} dari {steps.length} langkah
        </p>
      </div>
      <Meter value={done} max={steps.length} label="Kemajuan persiapan" tone="violet" size="sm" className="mt-3" />
      <ol className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.key}>
            <Link
              href={step.href}
              className={cn(
                "group flex h-full items-start gap-3 rounded-xl p-3 ring-1 transition-colors",
                step === next ? "bg-primary-50 ring-primary-200" : "ring-line hover:bg-canvas",
              )}
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold",
                  step.done ? "bg-secondary-500 text-white" : "bg-canvas text-ink-soft ring-1 ring-line",
                )}
              >
                {step.done ? <Check className="size-3.5" aria-label="Selesai" /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-sm font-semibold", step.done && "text-ink-muted line-through")}>
                  {step.title}
                  {step.optional && <span className="font-normal text-ink-muted"> (opsional)</span>}
                </span>
                <span className="block text-xs text-ink-muted">{step.hint}</span>
              </span>
              {!step.done && <ChevronRight className="mt-0.5 size-4 shrink-0 text-ink-muted transition group-hover:translate-x-0.5" aria-hidden />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
