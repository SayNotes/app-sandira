"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, X } from "lucide-react";
import { LogoMark } from "./brand";
import { cx } from "./ui";

const LINKS = [
  { href: "/", label: "Beranda", note: "Tentang Sandira" },
  { href: "/sandbox", label: "Sandbox 1-Klik", note: "Coba semua peran tanpa login" },
  { href: "/c/sukamaju-2026", label: "Studi Kasus Sukamaju", note: "Siklus APBDes 2026" },
  { href: "/masuk", label: "Masuk", note: "Token warga atau email staf" },
  { href: "/verifikasi/laporan", label: "Verifikasi Laporan", note: "Cek keaslian Berita Acara" },
  { href: "/admin", label: "Panel Admin", note: "Siklus & token pemilih" },
];

/*
 * Menu dirender lewat portal ke <body>: header yang memakai backdrop-blur
 * menjadi containing block untuk elemen `fixed`, sehingga menu layar penuh
 * akan terkurung setinggi header bila dirender di dalamnya.
 */
export function MenuButton({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Buka menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cx(
          "group flex size-11 flex-col items-end justify-center gap-[6px] rounded-full transition",
          tone === "light" ? "text-white hover:bg-white/10" : "text-ink hover:bg-ink/5",
        )}
      >
        <span className="mr-2.5 h-[1.5px] w-6 bg-current transition-all group-hover:w-5" />
        <span className="mr-2.5 h-[1.5px] w-6 bg-current" />
        <span className="mr-2.5 h-[1.5px] w-4 bg-current transition-all group-hover:w-6" />
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu utama"
              className="fixed inset-0 z-[80] flex animate-fade flex-col bg-sky text-white"
            >
              <div className="gutter flex h-20 items-center justify-between">
                <Link
                  href="/"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 font-bold tracking-tight"
                >
                  <LogoMark tone="light" /> Sandira
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup menu"
                  className="flex size-11 items-center justify-center rounded-full ring-1 ring-white/40 hover:bg-white/10"
                >
                  <X className="size-5" />
                </button>
              </div>
              <nav className="gutter flex flex-1 flex-col justify-center">
                <ul className="divide-y divide-white/20 border-y border-white/20">
                  {LINKS.map((l, i) => (
                    <li
                      key={l.href}
                      className="animate-rise"
                      style={{ animationDelay: `${i * 50}ms` }}
                    >
                      <Link
                        href={l.href}
                        onClick={() => setOpen(false)}
                        className="group flex items-center justify-between gap-6 py-4 md:py-5"
                      >
                        <span className="flex items-baseline gap-5">
                          <span className="font-mono text-xs text-white/60">0{i + 1}</span>
                          <span className="text-[clamp(1.75rem,5vw,3.5rem)] leading-none font-bold tracking-[-0.03em] transition group-hover:translate-x-2">
                            {l.label}
                          </span>
                        </span>
                        <span className="hidden items-center gap-2 text-sm text-white/75 md:flex">
                          {l.note}
                          <ArrowUpRight className="size-5 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <p className="gutter pb-8 text-sm text-white/70">
                Sandira · Sanding &amp; Suara — Techcomfest 2027, Smart Governance &amp; Public
                Service
              </p>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
