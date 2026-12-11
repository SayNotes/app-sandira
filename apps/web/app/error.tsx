"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <Card>
        <CardBody className="space-y-4">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--injected-bg)] text-[var(--injected)]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-bold text-[var(--text)]">
            Halaman mengalami kendala saat dimuat
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            {error.message ||
              "Terjadi kendala sementara pada pemrosesan halaman. Data siklus dan jejak audit Anda tetap aman."}
          </p>
          <div className="flex items-center gap-3 pt-2">
            <Button onClick={reset}>Muat Ulang Halaman</Button>
            <Link
              href="/"
              className="inline-flex h-9 items-center rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-subtle)]"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
