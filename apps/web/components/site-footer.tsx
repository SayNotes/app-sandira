import Link from "next/link";
import { PHOTO_CREDITS } from "@/lib/media";
import { LogoMark } from "@/components/brand";

const COLUMNS = [
  {
    title: "Menu Utama",
    links: [
      { href: "/sandbox", label: "Coba simulasi" },
      { href: "/c/sukamaju-2026/voting", label: "Pilih usulan warga" },
      { href: "/c/sukamaju-2026/diff", label: "Bandingkan usulan & anggaran" },
      { href: "/verifikasi/laporan", label: "Cek keaslian laporan" },
    ],
  },
  {
    title: "Masuk & Catatan",
    links: [
      { href: "/masuk", label: "Masuk warga & petugas" },
      { href: "/admin", label: "Halaman pengurus desa" },
      { href: "/c/sukamaju-2026/audit", label: "Riwayat semua perubahan" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-sky-700 text-white">
      <div className="gutter grid gap-12 pt-16 pb-10 md:grid-cols-12 md:pt-20">
        <div className="md:col-span-5">
          <Link href="/" className="flex items-center gap-3 text-lg font-bold">
            <LogoMark tone="light" /> Sandira
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/85">
            Sanding &amp; Suara: layanan terbuka agar warga desa mudah melihat apakah usulan musyawarah benar-benar masuk ke anggaran desa.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title} className="md:col-span-2">
            <p className="text-xs font-semibold tracking-[0.16em] text-white/75 uppercase">{col.title}</p>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-white/80 transition hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="md:col-span-3">
          <p className="text-xs font-semibold tracking-[0.16em] text-white/75 uppercase">Kredit foto</p>
          <ul className="mt-4 flex flex-col gap-1.5 text-xs text-white/80">
            {PHOTO_CREDITS.map((c) => (
              <li key={c.url}>
                <a href={c.url} target="_blank" rel="noreferrer" className="hover:text-white">
                  {c.label}: {c.author} ({c.license})
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="relative">
        <p aria-hidden className="display-xxl gutter relative -mb-[2.4vw] text-center text-[19.4vw] text-white select-none">
          SANDIRA
        </p>
      </div>
      <div className="gutter relative flex flex-col justify-between gap-2 border-t border-white/20 py-5 text-xs text-white/75 sm:flex-row">
        <span>© 2026 Tim Sandira. Data contoh desa hanya untuk simulasi latihan.</span>
        <span>Terbuka untuk seluruh warga desa &amp; kelurahan</span>
      </div>
    </footer>
  );
}
