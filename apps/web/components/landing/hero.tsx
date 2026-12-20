import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PHOTOS } from "@/lib/media";
import { HeroIntro } from "@/components/landing/hero-intro";
import { INTRO_CURTAIN } from "@/lib/intro";
import { HeroSkyVideo } from "@/components/landing/hero-sky-video";
import { PracticeButton } from "@/components/landing/practice-button";
import { MenuButton } from "@/components/site-menu";
import { LogoMark } from "@/components/brand";
import { buttonClass } from "@/components/ui";

const NAV = [
  { href: "#alur", label: "Cara Kerja" },
  { href: "#fitur", label: "Cara Memilih" },
  { href: "#studi-kasus", label: "Contoh Desa" },
  { href: "#verifikasi", label: "Keamanan Data" },
];

/*
 * Hero ala poster: foto gedung IKN berlapis. Paling belakang foto langit berawan + gedung, di atasnya video langit yang
 * sama dengan awan berarak (hero-sky-video.tsx), lalu judul, dan paling depan potongan gedung (alpha), jadi menara
 * "menembus" huruf dan awan lewat di baliknya. Semua lapisan memakai ukuran & object-position yang sama supaya sejajar.
 * PHOTO_SIZES: di layar tegak foto tampil selebar ±144% tinggi layar (object-cover), bukan 100vw,
 * jadi HP & tablet butuh berkas yang lebih lebar agar tidak buram.
 */
const PHOTO_POS = "object-cover object-[50%_32%]";
const PHOTO_SIZES = "(max-aspect-ratio: 1672/1166) 144vh, 100vw";

/*
 * Urutan pembuka (ms sejak halaman tampil):
 * 1. layar putih: huruf "sandira" melompat menjadi titik yang berputar seperti tanda memuat, lalu tersusun lagi
 *    (0–CURTAIN_START, hero-intro.tsx);
 * 2. mulai CURTAIN_START, tirai putih terangkat dari bawah ke atas sementara kedua lapisan foto naik
 *    ke tempatnya, jadi gedung terlihat lebih dulu (tirai & foto berdurasi dan berkurva sama, lihat globals.css);
 * 3. huruf SANDIRA naik bergantian dari kiri, lalu menu dan ajakan di bawah.
 * Gerak dikurangi: tirai tidak ditampilkan dan semuanya langsung di posisi akhir.
 * Kunjungan berikutnya dalam sesi yang sama (termasuk dimuat ulang) melewati layar putih: --intro-skip (globals.css)
 * memajukan semua jeda sebesar CURTAIN_START, jadi gedung langsung naik.
 */
const CURTAIN_START = INTRO_CURTAIN;
const at = (ms: number) => `calc(${ms}ms - var(--intro-skip, 0ms))`;
const SCENE_IN = "animate-hero-scene motion-reduce:animate-none";
const SCENE_DELAY = { animationDelay: at(CURTAIN_START) };
const LETTERS = [..."SANDIRA"];
const LETTER_START = CURTAIN_START + 350;
const LETTER_STEP = 65;
const UI_START = CURTAIN_START + 850;

export function Hero() {
  return (
    <section
      className="hero-root relative isolate h-[100svh] min-h-[600px] w-full overflow-hidden bg-sky-800 text-white"
      style={{ "--intro-len": `${CURTAIN_START}ms` } as CSSProperties}
      aria-label="Sandira"
    >
      <Image
        src={PHOTOS.heroBg}
        alt="Gedung pemerintahan di Ibu Kota Nusantara dengan lambang Garuda Pancasila"
        fill
        preload
        fetchPriority="high"
        quality={85}
        sizes={PHOTO_SIZES}
        className={`${PHOTO_POS} ${SCENE_IN}`}
        style={SCENE_DELAY}
      />
      <HeroSkyVideo className={`${PHOTO_POS} ${SCENE_IN}`} style={SCENE_DELAY} />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(14_68_102/0.55)_0%,rgb(14_68_102/0.08)_28%,transparent_45%)]" />

      <h1 className="pointer-events-none absolute inset-x-0 top-[25%] text-center md:top-[17%] lg:top-[18%]">
        {/* Bayangan gelap lembut: huruf putih tetap terbaca saat awan putih lewat di belakangnya. Lapisan diam sendiri
            (text-shadow), bukan filter pada judul: filter di atas video dihitung ulang di setiap frame video.
            font-kerning dimatikan agar jaraknya sama dengan huruf inline-block di bawah. */}
        <span
          aria-hidden
          className="display-xxl absolute inset-x-0 top-0 block animate-fade text-[19.4vw] text-transparent will-change-transform [font-kerning:none] [text-shadow:0_4px_44px_rgb(11_31_51/0.55),0_1px_6px_rgb(11_31_51/0.25)] motion-reduce:animate-none"
          style={{ animationDelay: at(LETTER_START + 250) }}
        >
          SANDIRA
        </span>
        <span aria-hidden className="display-xxl relative block text-[19.4vw] text-white">
          {/* Celah di garis dasar: hanya tepi bawah yang memotong, jadi huruf terlihat naik dari baliknya. */}
          <span className="block [clip-path:inset(-25%_-5%_-0.06em_-5%)]">
            {LETTERS.map((letter, i) => (
              <span
                key={i}
                className="inline-block animate-hero-letter motion-reduce:animate-none"
                style={{ animationDelay: at(LETTER_START + i * LETTER_STEP) }}
              >
                {letter}
              </span>
            ))}
          </span>
        </span>
        <span className="sr-only">Sandira: Sanding &amp; Suara</span>
      </h1>

      <Image
        src={PHOTOS.heroFg}
        alt=""
        aria-hidden
        fill
        preload
        quality={85}
        sizes={PHOTO_SIZES}
        className={`${PHOTO_POS} ${SCENE_IN} pointer-events-none`}
        style={SCENE_DELAY}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-[linear-gradient(0deg,rgb(11_31_51/0.9)_0%,rgb(11_31_51/0.72)_42%,transparent_100%)] md:hidden" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_70%_at_0%_100%,rgb(11_31_51/0.82)_0%,rgb(11_31_51/0.45)_38%,transparent_62%),radial-gradient(40%_35%_at_100%_100%,rgb(11_31_51/0.6)_0%,transparent_100%)]" />

      {/* bilah atas */}
      <header
        className="gutter absolute inset-x-0 top-0 z-20 flex h-20 animate-fade items-center justify-between motion-reduce:animate-none md:h-24"
        style={{ animationDelay: at(UI_START) }}
      >
        <Link href="/" className="flex items-center gap-3" aria-label="Sandira, beranda">
          <LogoMark tone="light" className="size-9" />
          <span className="leading-tight">
            <span className="block text-lg font-bold tracking-tight text-white">Sandira</span>
            <span className="hidden text-xs font-semibold tracking-[0.2em] text-white/80 uppercase sm:block">Sanding &amp; Suara</span>
          </span>
        </Link>
        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 whitespace-nowrap lg:flex xl:gap-16" aria-label="Navigasi beranda">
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

      {/* bawah */}
      <div className="gutter absolute inset-x-0 bottom-0 z-20 pb-8 md:pb-10">
        <div className="max-w-xl animate-rise motion-reduce:animate-none" style={{ animationDelay: at(UI_START + 100) }}>
          <p className="text-[clamp(1.15rem,1.9vw,1.6rem)] leading-snug font-semibold text-balance">
            Mengawal usulan warga dari musyawarah desa sampai anggaran resmi disahkan.
          </p>
          <p className="mt-2 text-base text-white/85">Punya kartu kode dari ketua RT/RW? Tekan tombol merah di bawah.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/masuk" className={buttonClass("primary", "lg")}>
              Pilih usulan warga <ArrowUpRight className="size-4" />
            </Link>
            <PracticeButton />
          </div>
        </div>
      </div>

      {/* Layar pembuka: putih dengan nama Sandira, lalu terangkat dari bawah memperlihatkan gedung. */}
      <HeroIntro />
    </section>
  );
}
