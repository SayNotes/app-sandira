import Link from "next/link";
import { LogoMark } from "@/components/brand";
import { cx } from "@/components/ui";
import { OWN_VILLAGE_PATH } from "@/lib/demo";

/** Tujuan Pembangunan Berkelanjutan yang didukung Sandira; tampil di footer setiap halaman. */
const SDG = { href: "https://sdgs.un.org/goals/goal16", goal: "Perdamaian, Keadilan, dan Kelembagaan yang Tangguh" };

const COLUMNS = [
  {
    title: "Menu Utama",
    links: [
      { href: "/sandbox", label: "Coba simulasi" },
      { href: `${OWN_VILLAGE_PATH}/voting`, label: "Pilih usulan warga" },
      { href: `${OWN_VILLAGE_PATH}/diff`, label: "Bandingkan usulan & anggaran" },
      { href: "/verifikasi/laporan", label: "Cek keaslian laporan" },
    ],
  },
  {
    title: "Masuk & Catatan",
    links: [
      { href: "/masuk", label: "Masuk warga & petugas" },
      { href: "/admin", label: "Halaman pengurus desa" },
      { href: `${OWN_VILLAGE_PATH}/audit`, label: "Riwayat semua perubahan" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="footer-dome bg-sky-700 text-white">
      <div className="gutter grid grid-cols-2 gap-x-6 gap-y-9 pt-20 pb-10 md:grid-cols-12 md:gap-12 md:pt-40">
        <div className="col-span-2 md:col-span-6">
          <Link href="/" className="flex items-center gap-3 text-lg font-bold transition hover:text-scarlet-300 focus-visible:text-scarlet-300">
            <LogoMark tone="light" /> Sandira
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/85">
            Sanding &amp; Suara: layanan terbuka agar warga desa mudah melihat apakah usulan musyawarah benar-benar masuk ke anggaran desa.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title} className="md:col-span-3">
            <p className="text-xs font-semibold tracking-[0.16em] text-white/75 uppercase">{col.title}</p>
            <ul className="mt-4 flex flex-col gap-2.5 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-white/80 transition hover:text-scarlet-300 focus-visible:text-scarlet-300">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <p aria-hidden className="display-xxl gutter text-center text-[19.4vw] text-white select-none">
        SANDIRA
      </p>
      {/* Ruang tambahan di bawah bila halaman punya bilah tombol tetap (data-bottom-bar), agar baris ini tidak tertutup. */}
      <div className="gutter pt-8 pb-6 in-[body:has([data-bottom-bar])]:pb-60 in-[body:has([data-bottom-bar])]:sm:pb-28">
        <div className="flex flex-col gap-5 border-t border-white/20 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <a
            href={SDG.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 text-sm leading-snug transition hover:text-scarlet-300 focus-visible:text-scarlet-300"
          >
            <span aria-hidden className="num flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-base font-extrabold text-sky-700">
              16
            </span>
            <span>
              <b className="block">Mendukung SDG 16</b>
              {SDG.goal}
            </span>
          </a>
          <p className="text-xs text-white/75">© 2026 Tim Sandira.</p>
        </div>
      </div>
    </footer>
  );
}

/** Footer satu baris untuk halaman kerja, halaman masuk, dan halaman 404, yang tidak memakai footer besar. */
export function CompactFooter({ className = "border-line bg-white text-muted" }: { className?: string }) {
  return (
    <footer
      className={cx(
        "gutter flex flex-col gap-x-6 gap-y-1 border-t py-3 text-xs sm:flex-row sm:items-center sm:justify-between print:hidden",
        "max-lg:in-[body:has([data-bottom-bar])]:pb-28",
        className,
      )}
    >
      <a href={SDG.href} target="_blank" rel="noopener noreferrer" className="py-1 transition hover:text-scarlet focus-visible:text-scarlet">
        Mendukung <b>SDG 16</b>: {SDG.goal}
      </a>
      <p className="shrink-0">© 2026 Tim Sandira.</p>
    </footer>
  );
}
