import Link from "next/link";
import { Card, CardBody } from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <Card>
        <CardBody className="space-y-3">
          <p className="font-mono-num text-xs font-semibold text-[var(--text-muted)]">
            404 · HALAMAN TIDAK DITEMUKAN
          </p>
          <h1 className="text-lg font-bold text-[var(--text)]">
            Siklus atau halaman yang Anda tuju tidak tersedia
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            Periksa kembali alamat tautan atau buka salah satu studi kasus anggaran dari halaman beranda.
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex h-9 items-center rounded-[8px] bg-[var(--brand)] px-4 text-sm font-medium text-white hover:bg-[var(--brand-hover)]"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
