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
    video.preload = "auto";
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
      onPlaying={() => setReady(true)}
      className={cx("pointer-events-none absolute inset-0 size-full transition-opacity duration-300", ready ? "opacity-100" : "opacity-0", className)}
      style={style}
    >
      <source src={HERO_VIDEO.tall} type="video/mp4" media={PORTRAIT} />
      <source src={HERO_VIDEO.wide} type="video/mp4" />
    </video>
  );
}
