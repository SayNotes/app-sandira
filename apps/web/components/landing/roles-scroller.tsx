"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { cx } from "@/components/ui";

type Clip = { src: string; poster: string };

/** HP tegak memakai potongan video tegak supaya gambarnya tetap tajam. */
const PORTRAIT = "(max-aspect-ratio: 3/4)";
/** Geser mendatar hanya dipakai bila pengguna tidak meminta gerak dikurangi dan layar cukup tinggi. */
const CAN_PIN = "(prefers-reduced-motion: no-preference) and (min-height: 30rem)";
/** Layar yang lebih pendek dari ini (px) menyembunyikan foto kartu agar kartu tetap muat. */
const PHOTO_MIN_STAGE = 720;
/** Jeda scroll (bagian dari tinggi layar), dibagi rata sebelum kartu bergeser dan setelah kartu terakhir tiba. */
const DWELL = 0.3;
/** Layar lebar: judul diam di kiri dan kartu memudar saat bergeser melewatinya. Di bawah ini judul ikut bergeser. */
const CAN_DOCK = "(min-width: 64rem)";

/**
 * Bagian "Pembagian tugas" bergaya galeri mendatar: saat di-scroll, layar berhenti (sticky),
 * lalu kartu peran bergeser ke kiri di atas video udara IKN yang ikut bergeser pelan. Di layar lebar
 * judul diam di kiri dan kartu memudar saat mendekatinya; di layar sempit judul ikut bergeser.
 * Tampil biasa (judul di atas, kartu dalam grid) bila JS belum jalan, `prefers-reduced-motion`,
 * layar terlalu pendek, atau kartu tidak muat setinggi layar (mis. pilihan huruf besar).
 */
export function RolesScroller({
  id,
  labelledBy,
  intro,
  items,
  wide,
  tall,
}: {
  id: string;
  labelledBy: string;
  intro: ReactNode;
  items: ReactNode[];
  wide: Clip;
  tall: Clip;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const probeRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mediaRef = useRef<HTMLDivElement>(null);
  const fadeTopRef = useRef<HTMLDivElement>(null);
  const fadeBottomRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [pinned, setPinned] = useState(false);
  const [dockable, setDockable] = useState(false);
  const docked = pinned && dockable;
  const [moving, setMoving] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);

  /** `fadeAt`: titik (px dari kiri panggung) tempat kartu mulai memudar; `cards`: posisi awal tiap kartu. */
  const geo = useRef({ travel: 0, dwell: 0, fadeAt: 0, cards: [] as { left: number; width: number }[] });
  const blockedFor = useRef<string | null>(null);
  const dockBlockedFor = useRef<string | null>(null);
  const wantPlay = useRef(false);
  const inView = useRef(false);

  /** Ukuran yang menentukan muat-tidaknya kartu. Tinggi diukur dalam svh agar bilah alamat HP tidak memicu ulang. */
  const envKey = useCallback(
    () => `${window.innerWidth}x${probeRef.current?.offsetHeight ?? 0}@${getComputedStyle(document.documentElement).fontSize}`,
    [],
  );

  /** Terapkan posisi scroll: kartu bergeser ke kiri, latar bergeser pelan, bilah kemajuan terisi. */
  const update = useCallback(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!section || !stage || !track) return;
    const { travel, dwell } = geo.current;
    const stageW = stage.clientWidth;
    const stageH = stage.clientHeight;
    const scrolled = Math.max(-section.getBoundingClientRect().top, 0);
    const p = travel > 0 ? Math.min(1, Math.max(0, (scrolled - dwell / 2) / travel)) : 0;
    track.style.transform = `translate3d(${(-p * travel).toFixed(1)}px,0,0)`;
    // Kartu yang melewati titik pudar meredup dan sedikit mengecil, hilang sebelum menyentuh judul.
    for (const [i, card] of geo.current.cards.entries()) {
      const el = cardRefs.current[i];
      if (!el) continue;
      const span = card.width * 0.8;
      const o = Math.min(1, Math.max(0, (card.left - p * travel - (geo.current.fadeAt - span)) / span));
      el.style.opacity = o.toFixed(3);
      el.style.transform = o < 1 ? `scale(${(0.92 + 0.08 * o).toFixed(4)})` : "";
    }
    mediaRef.current?.style.setProperty("transform", `translate3d(${((0.5 - p) * 0.1 * stageW).toFixed(1)}px,0,0)`);
    // Gradasi sambungan menempel di tepi bagian, bukan di layar: yang atas tergulir keluar begitu layar
    // berhenti, yang bawah baru naik menjelang bagian ini selesai. Selama kartu bergeser video tetap terang.
    const lift = Math.min(scrolled, stageH);
    const drop = Math.min(Math.max(travel + dwell - scrolled, 0), stageH);
    fadeTopRef.current?.style.setProperty("transform", `translate3d(0,${(-lift).toFixed(1)}px,0)`);
    fadeBottomRef.current?.style.setProperty("transform", `translate3d(0,${drop.toFixed(1)}px,0)`);
    barRef.current?.style.setProperty("transform", `scaleX(${p.toFixed(4)})`);
  }, []);

  /** Ukur jarak geser. Bila kartu lebih tinggi dari ruang yang ada, kembali ke tampilan biasa. */
  const measure = useCallback(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const frame = frameRef.current;
    const track = trackRef.current;
    if (!section || !stage || !frame || !track) return;
    track.dataset.compact = String(stage.clientHeight < PHOTO_MIN_STAGE);
    const pad = getComputedStyle(frame);
    const room = frame.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
    if (track.offsetHeight > room) {
      blockedFor.current = envKey();
      setPinned(false);
      return;
    }
    const intro = introRef.current;
    let fadeAt = 0;
    let cards: { left: number; width: number }[] = [];
    if (docked && intro) {
      // Judul diam harus muat setinggi panggung; bila tidak (huruf besar, layar pendek), judul ikut bergeser.
      if (intro.offsetHeight > stage.clientHeight - 48) {
        dockBlockedFor.current = envKey();
        setDockable(false);
        return;
      }
      const introRight = Math.ceil(intro.getBoundingClientRect().right - stage.getBoundingClientRect().left);
      const gap = Math.round(Math.min(112, Math.max(48, stage.clientWidth * 0.06)));
      fadeAt = introRight + gap;
      track.style.paddingLeft = `${fadeAt}px`;
      // Tidak ada kartu yang terlihat di atas judul: tepi kiri bingkai memudar ke transparan.
      const mask = `linear-gradient(to right, transparent ${introRight}px, #000 ${fadeAt}px)`;
      frame.style.setProperty("mask-image", mask);
      frame.style.setProperty("-webkit-mask-image", mask);
      cards = cardRefs.current.map((el) => ({ left: el?.offsetLeft ?? 0, width: el?.offsetWidth ?? 0 }));
    }
    const travel = Math.max(0, Math.ceil(track.offsetWidth - stage.clientWidth));
    const dwell = travel > 0 ? Math.round(stage.clientHeight * DWELL) : 0;
    geo.current = { travel, dwell, fadeAt, cards };
    section.style.height = travel > 0 ? `calc(100svh + ${travel + dwell}px)` : "";
    setMoving(travel > 0);
    update();
  }, [docked, envKey, update]);

  // Pilih mode: geser mendatar bila diizinkan dan belum terbukti tidak muat untuk ukuran layar ini.
  useEffect(() => {
    const mq = window.matchMedia(CAN_PIN);
    let timer = 0;
    const wide = window.matchMedia(CAN_DOCK);
    const sync = () => {
      const key = envKey();
      setPinned(mq.matches && blockedFor.current !== key);
      setDockable(wide.matches && dockBlockedFor.current !== key);
    };
    const later = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(sync, 150);
    };
    sync();
    mq.addEventListener("change", sync);
    wide.addEventListener("change", sync);
    window.addEventListener("resize", later);
    // Pilihan ukuran huruf (html[data-text]) mengubah tinggi kartu tanpa memicu resize.
    const mo = new MutationObserver(later);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-text"] });
    return () => {
      window.clearTimeout(timer);
      mq.removeEventListener("change", sync);
      wide.removeEventListener("change", sync);
      window.removeEventListener("resize", later);
      mo.disconnect();
    };
  }, [envKey]);

  // Mode mendatar: ukur sebelum digambar, ukur ulang saat ukuran berubah, ikuti scroll.
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    const frame = frameRef.current;
    if (!section || !stage || !track || !frame) return;
    // Lepas gaya mode judul diam (dipasang lagi oleh measure bila masih berlaku).
    track.style.removeProperty("padding-left");
    frame.style.removeProperty("mask-image");
    frame.style.removeProperty("-webkit-mask-image");
    for (const el of cardRefs.current) {
      el?.style.removeProperty("opacity");
      el?.style.removeProperty("transform");
    }
    if (!pinned) {
      section.style.removeProperty("height");
      track.style.removeProperty("transform");
      mediaRef.current?.style.removeProperty("transform");
      fadeTopRef.current?.style.removeProperty("transform");
      fadeBottomRef.current?.style.removeProperty("transform");
      delete track.dataset.compact;
      geo.current = { travel: 0, dwell: 0, fadeAt: 0, cards: [] };
      setMoving(false);
      return;
    }
    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(stage);
    ro.observe(track);
    if (introRef.current) ro.observe(introRef.current);
    let raf = 0;
    const onScroll = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          update();
        });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [pinned, docked, measure, update]);

  /** Video hanya diputar saat bagian ini dekat layar, dan tidak otomatis bila gerak dikurangi atau mode hemat data. */
  const syncVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (wantPlay.current && inView.current) {
      video.muted = true;
      video.play().catch(() => setPlaying(false));
    } else if (!video.paused) {
      video.pause();
    }
  }, []);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    wantPlay.current = !calm && !saveData;
    const section = sectionRef.current;
    if (!section) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        inView.current = entry?.isIntersecting ?? false;
        syncVideo();
      },
      { rootMargin: "25% 0px" },
    );
    io.observe(section);
    return () => io.disconnect();
  }, [syncVideo]);

  const toggleVideo = () => {
    wantPlay.current = !playing;
    syncVideo();
  };

  /** Fokus keyboard ke elemen yang masih di luar layar: scroll halaman sampai elemen itu bergeser masuk. */
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    const { travel, dwell, fadeAt } = geo.current;
    if (!pinned || travel <= 0 || !section || !stage || !track) return;
    const box = stage.getBoundingClientRect();
    const el = event.target.getBoundingClientRect();
    // Area terlihat dimulai setelah judul (mode judul diam) atau dari tepi kiri panggung.
    const visibleLeft = box.left + fadeAt;
    if (el.left >= visibleLeft && el.right <= box.right) return;
    const offset = el.left - track.getBoundingClientRect().left;
    const p = Math.min(1, Math.max(0, (offset - (fadeAt || box.width / 4)) / travel));
    window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top + dwell / 2 + p * travel });
  };

  const videoLabel = playing ? "Jeda video latar" : "Putar video latar";

  return (
    <section
      ref={sectionRef}
      id={id}
      aria-labelledby={labelledBy}
      className={cx("relative isolate scroll-mt-6 bg-ink text-white", !pinned && "py-24 md:py-32")}
    >
      <div ref={probeRef} aria-hidden className="pointer-events-none invisible absolute top-0 left-0 h-svh w-px" />

      {/* overflow-clip (bukan hidden) agar fokus keyboard tidak bisa menggeser panggung; hidden hanya cadangan Safari lama */}
      <div ref={stageRef} className={pinned ? "sticky top-0 h-svh overflow-hidden supports-[overflow:clip]:overflow-clip" : "contents"}>
        {/* Latar: video udara IKN. Selama mode mendatar ikut bergeser pelan agar terasa berlapis. */}
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
          <div ref={mediaRef} className="absolute inset-y-0 -inset-x-[6%] will-change-transform">
            <Image src={wide.poster} alt="" fill sizes="100vw" className="object-cover [@media(max-aspect-ratio:3/4)]:hidden" />
            <Image src={tall.poster} alt="" fill sizes="100vw" className="hidden object-cover [@media(max-aspect-ratio:3/4)]:block" />
            <video
              ref={videoRef}
              muted
              loop
              playsInline
              preload="none"
              disablePictureInPicture
              disableRemotePlayback
              tabIndex={-1}
              onPlaying={() => {
                setPlaying(true);
                setReady(true);
              }}
              onPause={() => setPlaying(false)}
              className={cx("absolute inset-0 size-full object-cover transition-opacity duration-1000", ready ? "opacity-100" : "opacity-0")}
            >
              <source src={tall.src} type="video/mp4" media={PORTRAIT} />
              <source src={wide.src} type="video/mp4" />
            </video>
          </div>
          {/* peneduh: tulisan putih tetap terbaca di atas video yang terang */}
          <div className="absolute inset-0 bg-ink/65 md:bg-ink/45" />
          <div className="absolute inset-0 hidden bg-linear-to-r from-ink/85 via-ink/40 to-transparent md:block" />
          {/* Sambungan tanpa batas: ink pekat di tepi atas (dari "Coba simulasi langsung") dan di tepi bawah
              (ke "Keamanan catatan" yang juga mulai dari ink). Posisinya mengikuti tepi bagian, lihat update. */}
          <div ref={fadeTopRef} className="fade-ink-down absolute inset-x-0 top-0 h-[45svh] will-change-transform" />
          <div ref={fadeBottomRef} className="fade-ink-up absolute inset-x-0 bottom-0 h-[45svh] will-change-transform" />
        </div>

        {docked ? (
          <div className="gutter pointer-events-none absolute inset-y-0 left-0 flex items-center">
            <div ref={introRef} className="pointer-events-auto w-[clamp(20rem,34vw,36rem)]">
              {intro}
            </div>
          </div>
        ) : null}

        <div ref={frameRef} onFocus={onFocus} className={cx(pinned && "flex h-full items-center py-12 md:py-20")}>
          <div
            ref={trackRef}
            className={cx(
              "group/track gutter",
              pinned ? "flex w-max items-stretch gap-5 will-change-transform md:gap-8 xl:gap-12" : "grid gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-4",
            )}
          >
            {/* di HP lebar judul dibatasi agar ujung kartu pertama mengintip: tanda bahwa isinya bergeser */}
            {docked ? null : (
              <div className={pinned ? "mr-[clamp(1rem,6vw,7rem)] w-[min(36rem,76vw)] shrink-0 self-center" : "col-span-full mb-8 max-w-2xl"}>
                {intro}
              </div>
            )}
            {items.map((item, i) => (
              // kartu sengaja lebar agar geseran (dan scroll) di bagian ini terasa panjang
              <div
                key={i}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                className={cx(pinned && "w-[min(26rem,86vw)] shrink-0 origin-left md:w-[clamp(24rem,36vw,32rem)]")}
              >
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="gutter pointer-events-none absolute inset-x-0 bottom-3 flex items-center gap-3 md:bottom-7">
          {moving ? (
            <div aria-hidden className="flex items-center gap-3 text-xs font-medium text-white/75">
              <span className="h-0.5 w-24 overflow-hidden rounded-full bg-white/25 md:w-48">
                <span ref={barRef} className="block h-full origin-left scale-x-0 rounded-full bg-white" />
              </span>
              <span>
                Gulir untuk melihat <span className="hidden sm:inline">semua </span>peran
              </span>
            </div>
          ) : null}
          <button
            type="button"
            onClick={toggleVideo}
            aria-label={videoLabel}
            title={videoLabel}
            className="pointer-events-auto ml-auto flex size-9 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/35 backdrop-blur transition hover:bg-white/20 md:size-10"
          >
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </button>
        </div>
      </div>
    </section>
  );
}
