"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cx } from "@/components/ui";
import { HERO_VIDEO } from "@/lib/media";
import { INTRO_CURTAIN, INTRO_SEEN_ATTR } from "@/lib/intro";

/** Animasi pembuka hero (hero.tsx) selesai kira-kira sekian ms setelah tirai mulai terangkat. */
const AFTER_CURTAIN = 1900;
/** HP & tablet tegak memakai potongan tengah video (lebih ringan), sama seperti video bagian "Pembagian tugas". */
const PORTRAIT = "(max-aspect-ratio: 3/4)";

/**
 * Langit hero yang bergerak: video awan berarak yang sudah ditempel ke langit foto gedung. Ukurannya sama dengan foto
 * latar hero dan frame pertamanya sama persis, jadi saat video mulai tidak ada lompatan. Tidak dimuat bila pengguna
 * meminta gerak dikurangi atau mode hemat data (foto diam tetap tampil), dan berhenti saat hero tidak terlihat.
 * Berkasnya baru diunduh setelah halaman termuat dan animasi pembuka selesai, supaya tidak berebut jaringan dan
 * prosesor dengan foto, huruf, dan skrip yang dibutuhkan lebih dulu.
 */
export function HeroSkyVideo({ className, style }: { className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    if (calm || saveData) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        video.muted = true;
        video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });
    let timer = 0;
    const introEnd = (document.documentElement.hasAttribute(INTRO_SEEN_ATTR) ? 0 : INTRO_CURTAIN) + AFTER_CURTAIN;
    const start = () => {
      timer = window.setTimeout(() => io.observe(video), Math.max(0, introEnd - performance.now()));
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      window.clearTimeout(timer);
      io.disconnect();
    };
  }, []);

  /** Tampil setelah frame pertama benar-benar tergambar (bukan sekadar mulai diputar), supaya peralihan dari foto mulus. */
  const reveal = (video: HTMLVideoElement) => {
    if (ready) return;
    const show = () => window.setTimeout(() => setReady(true), 200);
    if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(show);
    else show();
  };

  return (
    <video
      ref={ref}
      aria-hidden
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      disableRemotePlayback
      tabIndex={-1}
      onPlaying={(e) => reveal(e.currentTarget)}
      className={cx("pointer-events-none absolute inset-0 size-full transition-opacity duration-300", ready ? "opacity-100" : "opacity-0", className)}
      style={style}
    >
      <source src={HERO_VIDEO.tall} type="video/mp4" media={PORTRAIT} />
      <source src={HERO_VIDEO.wide} type="video/mp4" />
    </video>
  );
}
