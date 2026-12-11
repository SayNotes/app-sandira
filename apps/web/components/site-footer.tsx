import Image from "next/image";
import Link from "next/link";
import { PHOTO_CREDITS, PHOTOS } from "@/lib/media";
import { LogoMark } from "@/components/brand";

const COLUMNS = [
  {
    title: "Produk",
    links: [
      { href: "/sandbox", label: "Sandbox 1-klik" },
      { href: "/c/sukamaju-2026/voting", label: "Ruang voting QV" },
      { href: "/c/sukamaju-2026/diff", label: "Perbandingan V1 vs V2" },
      { href: "/verifikasi/laporan", label: "Verifikasi laporan" },
    ],
  },
  {
    title: "Akses",
    links: [
      { href: "/masuk", label: "Masuk warga & staf" },
      { href: "/admin", label: "Panel admin" },
      { href: "/c/sukamaju-2026/audit", label: "Jejak audit publik" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-ink text-white">
      <div className="gutter grid gap-12 pt-16 pb-10 md:grid-cols-12 md:pt-20">
        <div className="md:col-span-5">
          <Link href="/" className="flex items-center gap-3 text-lg font-bold">
            <LogoMark tone="light" /> Sandira
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">
            Sanding &amp; Suara: platform akuntabilitas perencanaan anggaran desa. Karya untuk Web Application Competition Techcomfest 2027, sub-tema Smart
            Governance &amp; Public Service.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title} className="md:col-span-2">
            <p className="text-xs font-semibold tracking-[0.16em] text-white/50 uppercase">{col.title}</p>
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
          <p className="text-xs font-semibold tracking-[0.16em] text-white/50 uppercase">Kredit foto</p>
          <ul className="mt-4 flex flex-col gap-1.5 text-xs text-white/55">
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
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-full overflow-hidden">
          <Image src={PHOTOS.istanaGaruda} alt="" fill sizes="100vw" className="object-cover object-[50%_40%] opacity-[0.18] mix-blend-luminosity" />
        </div>
        <p aria-hidden className="display-xxl gutter relative -mb-[2.4vw] text-center text-[19.4vw] text-white select-none">
          SANDIRA
        </p>
      </div>
      <div className="gutter relative flex flex-col justify-between gap-2 border-t border-white/10 py-5 text-xs text-white/50 sm:flex-row">
        <span>© 2026 Tim Sandira. Data studi kasus bersifat simulasi.</span>
        <span>Dibangun tanpa template · Next.js · PostgreSQL</span>
      </div>
    </footer>
  );
}
