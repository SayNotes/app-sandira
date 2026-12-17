"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cx } from "@/components/ui";
import { HERO_VIDEO } from "@/lib/media";

/** HP & tablet tegak memakai potongan tengah video (lebih ringan), sama seperti video bagian "Pembagian tugas". */
const PORTRAIT = "(max-aspect-ratio: 3/4)";

/**
 * Langit hero yang bergerak: video awan berarak yang sudah ditempel ke langit foto gedung. Ukurannya sama dengan foto
 * latar hero dan frame pertamanya sama persis, jadi saat video mulai tidak ada lompatan. Tidak dimuat bila pengguna
 * meminta gerak dikurangi atau mode hemat data (foto diam tetap tampil), dan berhenti saat hero tidak terlihat.
 * Mulai diunduh dan diputar begitu komponen aktif, saat layar pembuka putih (hero-intro.tsx) masih menutupi hero,
 * supaya awan sudah bergerak ketika tirai terangkat, bukan diam dulu lalu tiba-tiba jalan. Layar pembuka hanya
 * animasi CSS ringan, dan foto hero sudah dimuat lebih dulu dengan prioritas tinggi.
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
    io.observe(video);
    return () => io.disconnect();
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
