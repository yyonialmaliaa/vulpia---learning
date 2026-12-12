import type { ReactNode } from "react";
import { Foxy, type FoxyPose } from "@/components/brand/foxy";
import { cn } from "@/lib/utils";

/** Kartu pembuka dashboard: hijau lime bersama Foxy, satu per halaman */
export function SpotlightCard({
  chip,
  pose = "wave",
  title,
  description,
  children,
  className,
}: {
  chip: string;
  pose?: FoxyPose;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("h-full overflow-hidden rounded-3xl bg-secondary-300 shadow-card", className)}>
      <div className="grid h-full grid-cols-[minmax(0,1fr)_6rem] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_10.5rem] xl:grid-cols-[minmax(0,1fr)_12.5rem]">
        <div className="self-center p-5 pr-0 sm:p-7 sm:pr-0">
          <p className="text-sm font-semibold text-secondary-900">{chip}</p>
          <h2 className="mt-1.5 font-display text-2xl leading-tight font-extrabold tracking-tight text-secondary-950 sm:text-[1.75rem]">
            {title}
          </h2>
          {description && <p className="mt-2 text-sm leading-relaxed text-secondary-950/75 sm:text-[15px]">{description}</p>}
          {children && <div className="mt-5 flex flex-wrap gap-2">{children}</div>}
        </div>
        <div className="pr-3 pb-4 sm:pr-6 sm:pb-6">
          <Foxy variant={pose} alt="" eager sizes="(min-width: 1280px) 200px, (min-width: 640px) 170px, 100px" className="w-full" />
        </div>
      </div>
    </section>
  );
}
