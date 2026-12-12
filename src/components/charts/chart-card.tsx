"use client";

import { BarChart3, Table2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Card, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Setiap grafik punya kembaran tabel supaya nilainya bisa dibaca tanpa hover */
export function ChartCard({
  title,
  description,
  chart,
  table,
  footer,
  className,
}: {
  title: string;
  description?: string;
  chart: ReactNode;
  table: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const options = [
    { key: "chart" as const, label: "Grafik", icon: BarChart3 },
    { key: "table" as const, label: "Tabel", icon: Table2 },
  ];

  return (
    <Card className={className}>
      <CardHeader
        title={title}
        description={description}
        action={
          <div role="group" aria-label="Pilih tampilan" className="flex rounded-full bg-canvas p-1">
            {options.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setView(option.key)}
                aria-pressed={view === option.key}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition",
                  view === option.key ? "bg-white text-ink shadow-card" : "text-ink-muted hover:text-ink",
                )}
              >
                <option.icon className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">{option.label}</span>
              </button>
            ))}
          </div>
        }
      />
      {view === "chart" ? chart : table}
      {footer}
    </Card>
  );
}

export function DataTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  return (
    <div className="max-h-80 overflow-auto rounded-2xl ring-1 ring-line">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-canvas">
          <tr>
            {columns.map((column, i) => (
              <th key={column} scope="col" className={cn("px-3 py-2 font-display font-semibold text-ink-soft", i ? "text-right" : "text-left")}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) => (
                <td key={i} className={cn("px-3 py-2", i ? "text-right tabular-nums" : "font-medium")}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
