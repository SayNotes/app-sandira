"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { INTRO_CURTAIN, INTRO_SEEN_ATTR, INTRO_STORAGE_KEY } from "@/lib/intro";

/*
 * Layar pembuka beranda (±2 detik), digambar di atas hero sampai tirainya terangkat:
 * 1. tujuh titik muncul satu per satu di cincin yang berputar seperti tanda memuat (titik huruf "i" berwarna Scarlet,
 *    seperti titik penyimpangan di logo);
 * 2. titik terbang bergantian ke tempat hurufnya dan berubah menjadi kata "sandira", lalu tirai terangkat (hero.tsx).
 * Kata "sandira" sengaja baru muncul di akhir, sekali saja, supaya tidak terasa tampil dua kali.
 * Semuanya CSS murni (keyframes intro-glyph & intro-dot di globals.css), jadi sudah berjalan sejak HTML pertama tampil
 * tanpa menunggu JavaScript. Diputar sekali per sesi: sesudahnya, kembali ke beranda atau memuat ulang halaman langsung
 * ke gedung karena <html> sudah bertanda data-intro-seen (lihat lib/intro.ts & globals.css). Pemuatan halaman lain
 * memakai loader ringan (components/page-loader.tsx).
 */

const WORD = [..."sandira"];
/** Pusat tiap huruf terhadap pusat kata (em), diukur dari Plus Jakarta Sans 600 dengan tracking -0.045em. */
const CENTER_X = [-1.374, -0.874, -0.337, 0.246, 0.658, 0.916, 1.341];
/** Tinggi titik saat tiba di tempat hurufnya (em, negatif = ke atas dari pusat kata). */
const DOT_Y = -0.2;
const RING_R = 0.68;
/** Jeda antarhuruf (ms) dan lama satu huruf menjalani seluruh urutan; harus cocok dengan --animate-intro-* di globals.css. */
const STEP = 45;
const RUN = 2000;
/** Cincin berputar dari awal sampai 55% durasi (lihat keyframes intro-dot) sejauh SPIN derajat. */
const SPIN = 480;
const SPIN_MS = RUN * 0.55;

const rad = (deg: number) => (deg * Math.PI) / 180;
const em = (n: number) => `${n.toFixed(3)}em`;

/**
 * Tiap titik punya jedanya sendiri (gelombang), jadi sudut awalnya dimajukan sejauh putaran selama jeda itu
 * supaya pada saat yang sama ketujuh titik tetap berjarak rata di cincin.
 */
function dotStyle(i: number): CSSProperties {
  const delay = i * STEP;
  const a0 = (i * 360) / WORD.length + (SPIN / SPIN_MS) * delay;
  const a1 = a0 + SPIN;
  return {
    animationDelay: `${delay}ms`,
    "--x": em(CENTER_X[i]!),
    "--y": em(DOT_Y),
    "--a0": `${a0.toFixed(1)}deg`,
    "--a1": `${a1.toFixed(1)}deg`,
    "--r": em(-RING_R),
    // Titik cincin saat keluar, ditulis tanpa rotasi: terbang lurus ke hurufnya.
    "--ox": em(RING_R * Math.sin(rad(a1))),
    "--oy": em(-RING_R * Math.cos(rad(a1))),
  } as CSSProperties;
}

export function HeroIntro() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Penyimpanan browser diblokir: penanda di <html> tetap berlaku sampai halaman dimuat ulang.
    }
    // Penanda <html> baru dipasang setelah tirai selesai terangkat, karena penanda itu langsung menyembunyikan layar ini.
    const markSeen = () => document.documentElement.setAttribute(INTRO_SEEN_ATTR, "");
    const timer = window.setTimeout(markSeen, INTRO_CURTAIN + 1500);
    return () => {
      window.clearTimeout(timer);
      // Pindah halaman sebelum tirai selesai: tetap dihitung sudah ditonton. Elemen yang masih terpasang berarti ini hanya
      // pemasangan ganda dari Strict Mode saat pengembangan.
      if (!el?.isConnected) markSeen();
    };
  }, []);

  return (
    <div
      ref={root}
      aria-hidden
      className="hero-intro pointer-events-none absolute inset-0 z-30 flex animate-intro-curtain items-center justify-center bg-white motion-reduce:hidden"
      style={{ animationDelay: `calc(${INTRO_CURTAIN}ms - var(--intro-skip, 0ms))` }}
    >
      <span className="relative text-[clamp(3.25rem,10vw,9rem)] leading-none font-semibold tracking-[-0.045em] text-ink">
        {WORD.map((letter, i) => (
          <span key={i} className="inline-block animate-intro-glyph" style={{ animationDelay: `${i * STEP}ms` }}>
            {letter}
          </span>
        ))}
        {WORD.map((letter, i) => (
          <span
            key={`dot-${i}`}
            className={`absolute top-1/2 left-1/2 -mt-[0.09em] -ml-[0.09em] size-[0.18em] animate-intro-dot rounded-full ${letter === "i" ? "bg-scarlet" : "bg-ink"}`}
            style={dotStyle(i)}
          />
        ))}
        <span
          className="absolute right-[0.04em] bottom-[86%] animate-fade text-[max(0.75rem,0.13em)] font-medium tracking-normal text-muted"
          style={{ animationDelay: `${Math.round(RUN * 0.8)}ms`, animationDuration: "0.6s" }}
        >
          sanding &amp; suara
        </span>
      </span>
    </div>
  );
}
