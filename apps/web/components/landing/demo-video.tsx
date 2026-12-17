"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { cx } from "@/components/ui";
import { DEMO_VIDEO } from "@/lib/media";

const BOX = "relative block aspect-video w-full overflow-hidden rounded-[28px] bg-ink shadow-[0_30px_60px_-24px_rgb(11_31_51/0.35)]";

/**
 * Video demo dari YouTube. Sebelum diputar hanya tampil gambar sampul (thumbnail yang sama dengan di YouTube), jadi
 * halaman tetap ringan dan belum ada skrip atau cookie YouTube. Setelah tombol ditekan, pemutar youtube-nocookie
 * langsung berputar di tempat yang sama dan fokus keyboard pindah ke pemutar.
 */
export function DemoVideo({ className, sizes }: { className?: string; sizes: string }) {
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (playing) frame.current?.focus();
  }, [playing]);

  if (playing) {
    return (
      <div className={cx(BOX, className)}>
        <iframe
          ref={frame}
          src={`https://www.youtube-nocookie.com/embed/${DEMO_VIDEO.youtubeId}?autoplay=1&rel=0&playsinline=1`}
          title={DEMO_VIDEO.title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setPlaying(true)}
      aria-label={`Putar video demo Sandira (${DEMO_VIDEO.durationText})`}
      className={cx(BOX, "group cursor-pointer", className)}
    >
      <Image src={DEMO_VIDEO.poster} alt="" fill sizes={sizes} quality={85} className="object-cover" />
      {/* Ukurannya ikut lebar sampul dan letaknya di celah antara judul dan gambar aplikasi, jadi tidak menutupi tulisan. */}
      <span
        aria-hidden
        className="absolute top-1/2 left-[48.5%] grid aspect-square w-[11%] max-w-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-scarlet text-white shadow-[0_12px_30px_-6px_rgb(176_25_29/0.6)] ring-4 ring-white/70 transition duration-300 group-hover:scale-110 motion-reduce:transition-none"
      >
        <Play className="ml-[6%] size-[42%] fill-current" />
      </span>
      <span aria-hidden className="num absolute right-3 bottom-3 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-white sm:right-4 sm:bottom-4">
        {DEMO_VIDEO.durationLabel}
      </span>
    </button>
  );
}
