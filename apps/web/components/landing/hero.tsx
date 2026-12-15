import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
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

/*
 * Hero ala poster: foto gedung IKN berlapis. Paling belakang langit tanpa awan + gedung, lalu awan yang berarak,
 * judul, dan paling depan potongan gedung (alpha), jadi menara "menembus" huruf dan awan lewat di baliknya.
 * Semua lapisan memakai ukuran & object-position yang sama supaya selalu sejajar.
 * PHOTO_SIZES: di layar tegak foto tampil selebar ±144% tinggi layar (object-cover), bukan 100vw,
 * jadi HP & tablet butuh berkas yang lebih lebar agar tidak buram.
 */
const PHOTO_POS = "object-cover object-[50%_32%]";
const PHOTO_SIZES = "(max-aspect-ratio: 1672/1166) 144vh, 100vw";

/*
 * Awan berarak: awan asli foto dipisah jadi lapisan sendiri (ukuran sama dengan fotonya). Dua salinan berjajar dan
 * seluruh jajaran bergeser satu lebar foto per putaran, jadi putarannya mulus (tepi kiri-kanan lapisan awan sudah
 * dipudarkan). Ukuran & posisi tiap salinan meniru object-cover + object-[50%_32%] foto 1672 × 1166 dengan satuan cq;
 * bingkainya seukuran hero. Posisi awal: salinan kanan tepat di tempat foto, jadi saat diam (gerak dikurangi) awan
 * ada di posisi aslinya.
 */
const PHOTO_W = "max(100cqw, 100cqh * 1672 / 1166)";
const PHOTO_H = "max(100cqw * 1166 / 1672, 100cqh)";
const CLOUD_STRIP = {
  width: `calc(${PHOTO_W} * 2)`,
  height: PHOTO_H,
  left: `calc((100cqw - ${PHOTO_W}) / 2 - ${PHOTO_W})`,
  top: `calc((100cqh - ${PHOTO_H}) * 0.32)`,
};

/*
 * Urutan pembuka (ms sejak halaman tampil):
 * 1. layar putih bertuliskan "sandira" muncul lalu memudar kabur (0–1000);
 * 2. mulai CURTAIN_START, tirai putih terangkat dari bawah ke atas sementara kedua lapisan foto naik
 *    ke tempatnya, jadi gedung terlihat lebih dulu (tirai & foto berdurasi dan berkurva sama, lihat globals.css);
 * 3. huruf SANDIRA naik bergantian dari kiri, lalu menu dan ajakan di bawah.
 * Gerak dikurangi: tirai tidak ditampilkan dan semuanya langsung di posisi akhir.
 */
const CURTAIN_START = 900;
const SCENE_IN = "animate-hero-scene motion-reduce:animate-none";
const SCENE_DELAY = { animationDelay: `${CURTAIN_START}ms` };
const LETTERS = [..."SANDIRA"];
const LETTER_START = 1250;
const LETTER_STEP = 65;
const UI_START = 1750;

export function Hero() {
  return (
    <section className="relative isolate h-[100svh] min-h-[600px] w-full overflow-hidden bg-sky-800 text-white" aria-label="Sandira">
      <Image
        src={PHOTOS.heroSky}
        alt="Gedung pemerintahan di Ibu Kota Nusantara dengan lambang Garuda Pancasila"
        fill
        preload
        fetchPriority="high"
        quality={85}
        sizes={PHOTO_SIZES}
        className={`${PHOTO_POS} ${SCENE_IN}`}
        style={SCENE_DELAY}
      />
      <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden [container-type:size] ${SCENE_IN}`} style={SCENE_DELAY}>
        <div className="absolute flex animate-cloud-drift will-change-transform motion-reduce:animate-none" style={CLOUD_STRIP}>
          {[0, 1].map((i) => (
            <div key={i} className="relative h-full flex-1">
              <Image src={PHOTOS.heroClouds} alt="" fill loading="eager" quality={85} sizes={PHOTO_SIZES} />
            </div>
          ))}
        </div>
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(14_68_102/0.55)_0%,rgb(14_68_102/0.08)_28%,transparent_45%)]" />

      <h1 className="pointer-events-none absolute inset-x-0 top-[25%] text-center md:top-[17%] lg:top-[18%]">
        <span aria-hidden className="display-xxl block text-[19.4vw] text-white drop-shadow-[0_10px_40px_rgb(14_68_102/0.25)]">
          {/* Celah di garis dasar: hanya tepi bawah yang memotong, jadi huruf terlihat naik dari baliknya. */}
          <span className="block [clip-path:inset(-25%_-5%_-0.06em_-5%)]">
            {LETTERS.map((letter, i) => (
              <span
                key={i}
                className="inline-block animate-hero-letter motion-reduce:animate-none"
                style={{ animationDelay: `${LETTER_START + i * LETTER_STEP}ms` }}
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
        style={{ animationDelay: `${UI_START}ms` }}
      >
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

      {/* bawah */}
      <div className="gutter absolute inset-x-0 bottom-0 z-20 pb-8 md:pb-10">
        <div className="max-w-xl animate-rise motion-reduce:animate-none" style={{ animationDelay: `${UI_START + 100}ms` }}>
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
      </div>

      {/* Layar pembuka: putih dengan nama Sandira, lalu terangkat dari bawah memperlihatkan gedung. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-30 flex animate-intro-curtain items-center justify-center bg-white motion-reduce:hidden"
        style={{ animationDelay: `${CURTAIN_START}ms` }}
      >
        <span className="relative animate-intro-word text-[clamp(3.25rem,10vw,9rem)] leading-none font-semibold tracking-[-0.045em] text-ink">
          sandira
          <span className="absolute right-[0.04em] bottom-[86%] text-[max(0.75rem,0.13em)] font-medium tracking-normal text-muted">
            sanding &amp; suara
          </span>
        </span>
      </div>
    </section>
  );
}
