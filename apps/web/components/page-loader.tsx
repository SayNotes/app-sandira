"use client";

import { Suspense, useCallback, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { PAGE_LOAD_START } from "@/lib/page-load";

/*
 * Loader ringan saat memuat ulang dan berpindah halaman: garis tipis di tepi atas layar. Isi halaman tidak ditutupi
 * atau ditunda, dan yang bergerak hanya transform & opacity.
 * - Halaman dimuat: garis berjalan sejak HTML pertama tampil (animasi CSS), selesai begitu halaman siap dipakai.
 * - Pindah halaman: dimulai sinyal dari instrumentation-client.ts, selesai begitu halaman barunya tampil.
 * Layar pembuka beranda (hero-intro.tsx) tetap terpisah; selama layar itu diputar, garis ini disembunyikan (globals.css).
 */

/** Batas waktu menunggu. Sesudahnya garis diselesaikan saja, misalnya bila perpindahannya dibatalkan. */
const MAX_WAIT = 8000;

export function PageLoader() {
  const bar = useRef<HTMLDivElement>(null);
  const loading = useRef(true);
  const timer = useRef(0);
  const current = useRef("");

  const finish = useCallback(() => {
    const el = bar.current;
    if (!el || !loading.current) return;
    loading.current = false;
    window.clearTimeout(timer.current);
    const { transform } = getComputedStyle(el);
    for (const a of el.getAnimations()) a.cancel();
    el.animate(
      [
        { transform, opacity: 1 },
        { transform: "none", opacity: 1, offset: 0.45 },
        { transform: "none", opacity: 0 },
      ],
      { duration: 450, easing: "ease-out" },
    );
  }, []);

  const ready = useCallback(
    (address: string) => {
      current.current = address;
      finish();
    },
    [finish],
  );

  useEffect(() => {
    const start = (e: Event) => {
      const el = bar.current;
      const to = new URL((e as CustomEvent<string>).detail, window.location.href);
      // Pindah ke bagian lain di halaman yang sama (#fitur) tidak memuat apa-apa.
      if (!el || to.pathname + to.search === current.current) return;
      loading.current = true;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(finish, MAX_WAIT);
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      for (const a of el.getAnimations()) a.cancel();
      el.animate(
        [
          { transform: still ? "translateX(-10%)" : "translateX(-100%)", opacity: 1 },
          { transform: "translateX(-10%)", opacity: 1 },
        ],
        { duration: MAX_WAIT, easing: "cubic-bezier(0.1, 0.7, 0.1, 1)", fill: "forwards" },
      );
    };
    window.addEventListener(PAGE_LOAD_START, start);
    return () => window.removeEventListener(PAGE_LOAD_START, start);
  }, [finish]);

  return (
    <>
      <div ref={bar} aria-hidden className="page-loader pointer-events-none fixed inset-x-0 top-0 z-[95] h-[3px] animate-page-loading bg-sky opacity-0 print:hidden">
        <span className="absolute inset-y-0 right-0 w-8 bg-scarlet" />
      </div>
      <Suspense fallback={null}>
        <PageReady onReady={ready} />
      </Suspense>
    </>
  );
}

/** Memberi tahu bahwa halaman di alamat sekarang sudah tampil. Terpisah karena useSearchParams wajib di dalam Suspense. */
function PageReady({ onReady }: { onReady: (address: string) => void }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    onReady(query ? `${pathname}?${query}` : pathname);
  }, [pathname, query, onReady]);
  return null;
}
