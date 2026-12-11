import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto flex max-w-[1360px] flex-col justify-between gap-4 px-4 py-8 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:px-6">
        <div className="space-y-1">
          <p className="font-semibold text-[var(--text)]">
            Sandira (Sanding &amp; Suara) — Audit Partisipatif Perencanaan Anggaran Desa &amp; Kelurahan
          </p>
          <p>
            Mendukung <strong className="text-[var(--text)]">SDG 16</strong> (Kelembagaan yang Akuntabel &amp; Inklusif). Seluruh perhitungan Quadratic Voting, pencocokan diff, dan rantai hash SHA-256 berjalan deterministik tanpa AI eksternal dan tanpa menyimpan NIK/Nomor KK.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Link href="/" className="hover:text-[var(--text)] hover:underline">
            Beranda
          </Link>
          <Link href="/masuk" className="hover:text-[var(--text)] hover:underline">
            Masuk Staf / Warga
          </Link>
        </div>
      </div>
    </footer>
  );
}
