import Link from "next/link";
import { LogoMark } from "@/components/brand";
import { OWN_VILLAGE_PATH } from "@/lib/demo";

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
      <div className="gutter pt-8 pb-6">
        <p className="border-t border-white/20 pt-5 text-xs text-white/75">
          © 2026 Tim Sandira.
        </p>
      </div>
    </footer>
  );
}
