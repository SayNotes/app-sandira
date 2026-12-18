"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, X } from "lucide-react";
import { LogoMark } from "./brand";
import { TextSizeButton, TextSizePicker } from "./text-size";
import { cx } from "./ui";

const LINKS = [
  { href: "/", label: "Beranda", note: "Mengenal Sandira" },
  { href: "/masuk", label: "Masuk & Pilih Usulan", note: "Pakai kartu kode warga atau akun petugas" },
  { href: "/sandbox", label: "Coba Simulasi", note: "Latihan langsung tanpa perlu akun" },
  { href: "/c/sukamaju-2026", label: "Contoh Desa Sukamaju", note: "Lihat anggaran tahun 2026" },
  { href: "/verifikasi/laporan", label: "Cek Keaslian Laporan", note: "Pastikan laporan yang Anda terima asli" },
  { href: "/admin", label: "Halaman Pengurus Desa", note: "Kelola musyawarah & cetak kartu kode" },
];

const PHOTOS = [
  { src: "/images/desa/musyawarah-warga.webp", alt: "Warga desa bermusyawarah" },
  { src: "/images/desa/gotong-royong-desa.webp", alt: "Warga desa bergotong royong" },
];

/* Panel menyapu dari bawah saat dibuka dan menghilang ke atas saat ditutup. */
const CLIP_START = "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)";
const CLIP_OPEN = "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)";
const CLIP_END = "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)";
const WIPE_MS = 900;
const EASE = "cubic-bezier(0.76, 0, 0.24, 1)";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* Tiap huruf punya bayangan teks 1.2em di bawahnya; saat disorot hurufnya naik bergantian
   sehingga salinannya bergulir masuk. Kata dibungkus utuh agar baris tidak patah di tengah kata. */
function RollingLabel({ text }: { text: string }) {
  let n = 0;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, w) => (
          <span key={w}>
            {w > 0 ? " " : null}
            <span className="inline-block overflow-hidden align-bottom leading-[1.1] whitespace-nowrap">
              {[...word].map((ch, c) => (
                <span
                  key={c}
                  className="inline-block transition-transform duration-500 ease-[cubic-bezier(0.625,0.05,0,1)] group-hover:-translate-y-[1.2em] group-focus-visible:-translate-y-[1.2em]"
                  style={{ textShadow: "0 1.2em currentColor", transitionDelay: `${n++ * 14}ms` }}
                >
                  {ch}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}

/*
 * Menu dirender lewat portal ke <body>: header sticky (z-40) membentuk stacking context
 * sendiri, sehingga menu layar penuh bisa tertutup elemen lain bila dirender di dalamnya.
 */
export function MenuButton({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const open = () => {
    if (mounted) return;
    clearTimeout(timer.current);
    setLeaving(false);
    setMounted(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
  };

  const close = useCallback(() => {
    setShown(false);
    setLeaving(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setMounted(false);
      setLeaving(false);
      triggerRef.current?.focus();
    }, WIPE_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!mounted) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [mounted, close]);

  useEffect(() => {
    if (shown) closeRef.current?.focus();
  }, [shown]);

  /* Elemen isi muncul setelah sapuan panel hampir selesai. */
  const reveal = (delayMs: number, from = "translateY(40px)") => ({
    transform: shown ? "none" : from,
    opacity: shown ? 1 : 0,
    transition: `transform 800ms cubic-bezier(0.16,1,0.3,1) ${shown ? delayMs : 0}ms, opacity 600ms ease ${shown ? delayMs : 0}ms`,
  });

  return (
    <>
      <TextSizeButton tone={tone} />
      <button
        ref={triggerRef}
        type="button"
        aria-label="Buka menu"
        aria-expanded={shown}
        onClick={open}
        className={cx(
          "group flex size-11 flex-col items-end justify-center gap-[6px] rounded-full transition",
          tone === "light" ? "text-white hover:bg-white/10 hover:text-scarlet-300" : "text-ink hover:bg-ink/5 hover:text-scarlet",
        )}
      >
        <span className="mr-2.5 h-[1.5px] w-6 bg-current transition-all group-hover:w-5" />
        <span className="mr-2.5 h-[1.5px] w-6 bg-current" />
        <span className="mr-2.5 h-[1.5px] w-4 bg-current transition-all group-hover:w-6" />
      </button>

      {mounted && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label="Menu utama"
              className="fixed inset-0 z-[80] overflow-y-auto bg-sky-700 text-white"
              style={{
                clipPath: shown ? CLIP_OPEN : leaving ? CLIP_END : CLIP_START,
                transition: `clip-path ${WIPE_MS}ms ${EASE}`,
              }}
            >
              <div
                className="flex min-h-full flex-col"
                style={{
                  transform: leaving ? "scale(0.94)" : "none",
                  opacity: leaving ? 0.5 : 1,
                  transition: "transform 700ms ease-in, opacity 700ms ease-in",
                }}
              >
                <div className="gutter flex h-20 shrink-0 items-center justify-between" style={reveal(250, "translateY(-12px)")}>
                  <Link href="/" onClick={close} className="flex items-center gap-3 font-bold tracking-tight transition hover:text-scarlet-300">
                    <LogoMark tone="light" /> Sandira
                  </Link>
                  <button
                    ref={closeRef}
                    type="button"
                    onClick={close}
                    aria-label="Tutup menu"
                    className="group flex size-11 items-center justify-center rounded-full ring-1 ring-white/40 transition hover:bg-white/10 hover:text-scarlet-300 hover:ring-scarlet-300"
                  >
                    <X className="size-5 transition-transform duration-500 group-hover:rotate-90" />
                  </button>
                </div>

                <div className="gutter grid flex-1 items-center gap-10 py-8 lg:grid-cols-12">
                  <nav aria-label="Daftar halaman" className="lg:col-span-8">
                    <ul className="border-t border-white/20">
                      {LINKS.map((l, i) => (
                        <li key={l.href} className="border-b border-white/20" style={reveal(380 + i * 60)}>
                          <Link
                            href={l.href}
                            onClick={close}
                            className="group flex items-center justify-between gap-6 py-3.5 outline-none transition-colors hover:text-scarlet-300 focus-visible:text-scarlet-300 md:py-4"
                          >
                            <span className="flex items-baseline gap-5">
                              <span className="font-mono text-xs text-white/60">0{i + 1}</span>
                              <span className="text-[clamp(1.6rem,4.4vw,3.25rem)] font-bold tracking-[-0.03em]">
                                <RollingLabel text={l.label} />
                              </span>
                            </span>
                            <ArrowUpRight className="size-6 shrink-0 transition duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" />
                          </Link>
                          <p className="-mt-1.5 pb-3 pl-9 text-sm text-white/70 md:hidden">{l.note}</p>
                        </li>
                      ))}
                    </ul>
                  </nav>

                  <div className="hidden gap-5 lg:col-span-4 lg:flex lg:flex-col">
                    {PHOTOS.map((p, i) => (
                      <figure
                        key={p.src}
                        className="relative aspect-[4/3] overflow-hidden rounded-2xl"
                        style={reveal(520 + i * 90, "scale(0.8)")}
                      >
                        <Image src={p.src} alt={p.alt} fill sizes="30vw" className="object-cover transition duration-700 hover:scale-105" />
                      </figure>
                    ))}
                  </div>
                </div>

                <div className="gutter flex flex-wrap items-end justify-between gap-6 pt-2 pb-8" style={reveal(640, "translateY(14px)")}>
                  <TextSizePicker />
                  <p className="text-sm text-white/80">
                    Sanding &amp; Suara · Mengawal usulan warga desa secara terbuka ·{" "}
                    <span className="font-mono">sandira.my.id</span>
                  </p>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
