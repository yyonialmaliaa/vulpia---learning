"use client";

import { RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { Foxy } from "@/components/brand/foxy";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-4 py-10 text-center">
      <Foxy variant="thinking" className="h-40 w-auto" sizes="150px" alt="" />
      <h1 className="mt-6 font-display text-2xl font-extrabold">Ada yang tidak beres</h1>
      <p className="mt-2 max-w-md text-ink-soft">
        Halaman ini gagal dimuat. Coba muat ulang. Kalau masih terjadi, laporkan ke admin sekolah
        {error.digest && (
          <>
            {" "}
            dengan kode <span className="font-mono font-semibold">{error.digest}</span>
          </>
        )}
        .
      </p>
      <Button onClick={reset} variant="inverted" className="mt-6">
        <RotateCcw aria-hidden />
        Coba lagi
      </Button>
    </main>
  );
}
