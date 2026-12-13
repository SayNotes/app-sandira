import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, LogIn, PlayCircle, ScanLine } from "lucide-react";
import { PHOTOS } from "@/lib/media";
import { MenuButton } from "@/components/site-menu";
import { LogoMark } from "@/components/brand";
import { buttonClass } from "@/components/ui";

const NAV = [
  { href: "#alur", label: "Cara Kerja" },
  { href: "#fitur", label: "Cara Memilih" },
  { href: "#studi-kasus", label: "Contoh Desa" },
  { href: "#verifikasi", label: "Keamanan Data" },
];

const RAIL = [
  { href: "/sandbox", label: "Coba simulasi", icon: PlayCircle },
  { href: "/verifikasi/laporan", label: "Cek keaslian laporan", icon: ScanLine },
  { href: "/masuk", label: "Masuk", icon: LogIn },
];

/*
 * Hero ala poster: foto gedung IKN dua lapis. Lapisan belakang = foto penuh,
 * lapisan depan = potongan gedung (alpha) di atas teks, jadi menara "menembus" huruf.
 * Kedua lapisan memakai object-position yang sama supaya selalu sejajar.
 */
const PHOTO_POS = "object-cover object-[50%_32%]";

export function Hero() {
  return (
    <section className="relative isolate h-[100svh] min-h-[600px] w-full overflow-hidden bg-sky-800 text-white" aria-label="Sandira">
      <Image
        src={PHOTOS.heroBg}
        alt="Gedung pemerintahan di Ibu Kota Nusantara dengan lambang Garuda Pancasila"
        fill
        preload
        fetchPriority="high"
        quality={85}
        sizes="100vw"
        className={PHOTO_POS}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(14_68_102/0.55)_0%,rgb(14_68_102/0.08)_28%,transparent_45%)]" />

      <h1 className="gutter pointer-events-none absolute inset-x-0 top-[25%] md:top-[17%]">
        <span className="@container block">
          <span className="display-xxl wordmark-justified animate-rise text-white drop-shadow-[0_10px_40px_rgb(14_68_102/0.25)]">SANDIRA</span>
        </span>
        <span className="sr-only">Sanding &amp; Suara</span>
      </h1>

      <Image
        src={PHOTOS.heroFg}
        alt=""
        aria-hidden
        fill
        preload
        quality={85}
        sizes="100vw"
        className={`${PHOTO_POS} pointer-events-none`}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-[linear-gradient(0deg,rgb(11_31_51/0.9)_0%,rgb(11_31_51/0.72)_42%,transparent_100%)] md:hidden" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_70%_at_0%_100%,rgb(11_31_51/0.82)_0%,rgb(11_31_51/0.45)_38%,transparent_62%),radial-gradient(40%_35%_at_100%_100%,rgb(11_31_51/0.6)_0%,transparent_100%)]" />

      {/* bilah atas */}
      <header className="gutter absolute inset-x-0 top-0 z-20 flex h-20 items-center justify-between md:h-24">
        <Link href="/" className="flex items-center gap-3" aria-label="Sandira, beranda">
          <LogoMark tone="light" className="size-9" />
          <span className="leading-tight">
            <span className="block text-lg font-bold tracking-tight text-white">Sandira</span>
            <span className="hidden text-xs font-semibold tracking-[0.2em] text-white/80 uppercase sm:block">Sanding &amp; Suara</span>
          </span>
        </Link>
        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-12 md:flex lg:gap-16" aria-label="Navigasi beranda">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="text-[17px] font-medium text-white/95 transition hover:text-white hover:underline hover:underline-offset-8">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/masuk" className="hidden rounded-full px-4 py-2 text-sm font-semibold text-white/90 transition hover:bg-white/10 sm:block">
            Masuk
          </Link>
          <MenuButton />
        </div>
      </header>

      {/* rel vertikal kiri, sejajar teks bawah agar tidak menimpa huruf besar */}
      <div className="absolute bottom-10 z-20 hidden flex-col items-center gap-5 md:left-8 md:flex xl:left-12">
        <span className="h-12 w-px bg-white/50" />
        {RAIL.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-label={label} title={label} className="text-white/85 transition hover:scale-110 hover:text-white">
            <Icon className="size-[18px]" strokeWidth={1.75} />
          </Link>
        ))}
      </div>

      {/* bawah */}
      <div className="gutter absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-8 pb-8 md:pb-10">
        <div className="max-w-xl animate-rise md:pl-12 xl:pl-14" style={{ animationDelay: "180ms" }}>
          <p className="text-[clamp(1.15rem,1.9vw,1.6rem)] leading-snug font-semibold text-balance">
            Mengawal usulan warga dari musyawarah desa sampai anggaran resmi disahkan.
          </p>
          <p className="mt-2 text-base text-white/85">Punya kartu kode dari ketua RT/RW? Tekan tombol merah di bawah.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/masuk" className={buttonClass("primary", "lg")}>
              Pilih usulan warga <ArrowUpRight className="size-4" />
            </Link>
            <Link href="/sandbox" className={buttonClass("light", "lg")}>
              Coba latihan dulu
            </Link>
          </div>
        </div>
        <div className="hidden flex-col items-end gap-4 text-right lg:flex">
          <a href="#tentang" className="flex size-12 items-center justify-center rounded-full ring-1 ring-white/50 transition hover:bg-white/10" aria-label="Gulir ke bawah">
            <ArrowDown className="size-4" />
          </a>
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-white/75 uppercase">Anggaran Desa</p>
            <p className="num text-lg font-medium text-white/95">2026</p>
          </div>
        </div>
      </div>
    </section>
  );
}
