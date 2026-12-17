"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { cx } from "@/components/ui";

type Clip = { src: string; poster: string };

/** HP tegak memakai potongan video tegak supaya gambarnya tetap tajam. */
const PORTRAIT = "(max-aspect-ratio: 3/4)";
/** Tumpukan kartu hanya dipakai bila pengguna tidak meminta gerak dikurangi dan layar cukup tinggi. */
const CAN_PIN = "(prefers-reduced-motion: no-preference) and (min-height: 30rem)";
/** Layar yang lebih pendek dari ini (px) menyembunyikan foto kartu agar kartu tetap muat. */
const PHOTO_MIN_STAGE = 720;
/** Jeda scroll (bagian dari tinggi layar), dibagi rata sebelum kartu bergeser dan setelah kartu terakhir tiba. */
const DWELL = 0.3;
/** Layar lebar: judul diam di kiri dan kartu menumpuk di sampingnya. Di bawah ini judul bergeser keluar lebih dulu. */
const CAN_DOCK = "(min-width: 64rem)";
/** Tiap kartu mendarat paling jauh sekian px lebih ke kanan dari kartu sebelumnya, sehingga tepi kartu lama terlihat. */
const OFFSET = 88;
/** Kartu di bawah miring ke kiri (derajat) dan menggelap untuk tiap kartu yang menumpuk di atasnya. */
const TILT = { docked: 1.8, narrow: 1 };
const SHADE = 0.16;
const SHADE_MAX = 0.42;

/**
 * Bagian "Pembagian tugas" bergaya tumpukan berkas: saat di-scroll, layar berhenti (sticky), lalu kartu peran
 * datang dari kanan dan mendarat satu per satu, masing-masing sedikit lebih ke kanan, di atas kartu sebelumnya yang
 * ikut miring. Video udara IKN di latar diam di tempat. Di layar lebar judul diam di kiri; di layar sempit judul
 * bergeser keluar lebih dulu.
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
  const shadeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const leadRef = useRef<HTMLDivElement>(null);
  const fadeTopRef = useRef<HTMLDivElement>(null);
  const fadeBottomRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [pinned, setPinned] = useState(false);
  const [dockable, setDockable] = useState(false);
  const docked = pinned && dockable;
  const [ready, setReady] = useState(false);

  /** `from`: posisi awal tiap kartu, `rest`: posisi mendaratnya (px dari kiri panggung), `tilt`: kemiringan per tumpukan. */
  const geo = useRef({ travel: 0, dwell: 0, tilt: 0, from: [] as number[], rest: [] as number[] });
  const blockedFor = useRef<string | null>(null);
  const dockBlockedFor = useRef<string | null>(null);
  const wantPlay = useRef(false);
  /** Posisi sudah pernah diterapkan untuk ukuran saat ini (lihat update & measure). */
  const applied = useRef(false);
  const inView = useRef(false);

  /** Ukuran yang menentukan muat-tidaknya kartu. Tinggi diukur dalam svh agar bilah alamat HP tidak memicu ulang. */
  const envKey = useCallback(
    () => `${window.innerWidth}x${probeRef.current?.offsetHeight ?? 0}@${getComputedStyle(document.documentElement).fontSize}`,
    [],
  );

  /** Terapkan posisi scroll: kartu bergeser ke kiri sampai mendarat di tumpukan, kartu di bawahnya miring dan menggelap. */
  const update = useCallback(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;
    const { travel, dwell, tilt, from, rest } = geo.current;
    const rect = section.getBoundingClientRect();
    // Jauh di luar layar: tidak ada yang perlu digeser. Batasnya longgar agar posisi ujungnya sempat diterapkan.
    const far = window.innerHeight;
    if (applied.current && (rect.top > far * 2 || rect.bottom < -far)) return;
    applied.current = true;
    const stageH = stage.clientHeight;
    const scrolled = Math.max(-rect.top, 0);
    const shift = Math.min(travel, Math.max(0, scrolled - dwell / 2));
    leadRef.current?.style.setProperty("transform", `translate3d(${(-shift).toFixed(1)}px,0,0)`);
    // Dari kartu teratas ke bawah: `depth` = berapa kartu yang sudah (atau sedang) menumpuk di atas kartu ini.
    let depth = 0;
    for (let i = from.length - 1; i >= 0; i--) {
      const x = Math.max(rest[i]!, from[i]! - shift);
      cardRefs.current[i]?.style.setProperty(
        "transform",
        `translate3d(${(x - from[i]!).toFixed(1)}px,0,0) rotate(${(-depth * tilt).toFixed(2)}deg)`,
      );
      shadeRefs.current[i]?.style.setProperty("opacity", Math.min(SHADE_MAX, depth * SHADE).toFixed(3));
      if (i > 0) {
        // Jarak tempuh kartu ini sejak kartu sebelumnya mendarat.
        const step = from[i]! - rest[i]! - (from[i - 1]! - rest[i - 1]!);
        depth += Math.min(1, Math.max(0, 1 - (x - rest[i]!) / step));
      }
    }
    // Gradasi sambungan menempel di tepi bagian, bukan di layar: yang atas tergulir keluar begitu layar
    // berhenti, yang bawah baru naik menjelang bagian ini selesai. Selama kartu menumpuk video terlihat penuh.
    const lift = Math.min(scrolled, stageH);
    const drop = Math.min(Math.max(travel + dwell - scrolled, 0), stageH);
    fadeTopRef.current?.style.setProperty("transform", `translate3d(0,${(-lift).toFixed(1)}px,0)`);
    fadeBottomRef.current?.style.setProperty("transform", `translate3d(0,${drop.toFixed(1)}px,0)`);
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
    const cards = cardRefs.current.filter((c) => c !== null);
    const first = cards[0];
    if (!first) return;
    const gutter = parseFloat(getComputedStyle(track).paddingRight);
    let dockAt = gutter;
    if (docked && intro) {
      // Judul diam harus muat setinggi panggung; bila tidak (huruf besar, layar pendek), judul ikut bergeser.
      if (intro.offsetHeight > stage.clientHeight - 48) {
        dockBlockedFor.current = envKey();
        setDockable(false);
        return;
      }
      const introRight = Math.ceil(intro.getBoundingClientRect().right - stage.getBoundingClientRect().left);
      dockAt = introRight + Math.round(Math.min(112, Math.max(48, stage.clientWidth * 0.06)));
      track.style.paddingLeft = `${dockAt}px`;
    }
    // Geseran tumpukan menyusut bila perlu agar kartu terakhir mendarat utuh di dalam layar.
    const spare = stage.clientWidth - gutter - dockAt - first.offsetWidth;
    const offset = Math.max(0, Math.min(OFFSET, spare / Math.max(1, cards.length - 1)));
    const from = cards.map((c) => c.offsetLeft);
    const rest = cards.map((_, i) => dockAt + i * offset);
    const travel = Math.max(0, Math.ceil(from.at(-1)! - rest.at(-1)!));
    const dwell = travel > 0 ? Math.round(stage.clientHeight * DWELL) : 0;
    geo.current = { travel, dwell, tilt: docked ? TILT.docked : TILT.narrow, from, rest };
    section.style.height = travel > 0 ? `calc(100svh + ${travel + dwell}px)` : "";
    applied.current = false;
    update();
  }, [docked, envKey, update]);

  // Pilih mode: tumpukan bila diizinkan dan belum terbukti tidak muat untuk ukuran layar ini.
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

  // Mode tumpukan: ukur sebelum digambar, ukur ulang saat ukuran berubah, ikuti scroll.
  useLayoutEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!section || !stage || !track) return;
    // Lepas gaya mode judul diam (dipasang lagi oleh measure bila masih berlaku).
    track.style.removeProperty("padding-left");
    if (!pinned) {
      section.style.removeProperty("height");
      leadRef.current?.style.removeProperty("transform");
      for (const card of cardRefs.current) card?.style.removeProperty("transform");
      for (const shade of shadeRefs.current) shade?.style.removeProperty("opacity");
      fadeTopRef.current?.style.removeProperty("transform");
      fadeBottomRef.current?.style.removeProperty("transform");
      delete track.dataset.compact;
      geo.current = { travel: 0, dwell: 0, tilt: 0, from: [], rest: [] };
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
      video.play().catch(() => undefined);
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

  /** Fokus keyboard ke elemen yang sudah lewat atau tertumpuk: scroll halaman sampai elemen itu terlihat lagi. */
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const section = sectionRef.current;
    const { travel, dwell, from, rest } = geo.current;
    if (!pinned || travel <= 0 || !section) return;
    const card = cardRefs.current.findIndex((c) => c?.contains(event.target));
    const top = section.getBoundingClientRect().top;
    const shift = Math.min(travel, Math.max(0, -top - dwell / 2));
    const landed = (i: number) => from[i]! - rest[i]!;
    const start = card < 0 ? 0 : landed(card);
    const end = card < 0 ? landed(0) / 2 : card + 1 < from.length ? (start + landed(card + 1)) / 2 : travel;
    if (shift >= start - 1 && shift <= end + 1) return;
    window.scrollTo({ top: window.scrollY + top + dwell / 2 + start });
  };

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
        {/* Latar: video udara IKN, diam di tempat selama kartu menumpuk. */}
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute inset-0">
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
              onPlaying={() => setReady(true)}
              className={cx("absolute inset-0 size-full object-cover transition-opacity duration-1000", ready ? "opacity-100" : "opacity-0")}
            >
              <source src={tall.src} type="video/mp4" media={PORTRAIT} />
              <source src={wide.src} type="video/mp4" />
            </video>
          </div>
          {/* peneduh rata di seluruh layar: tulisan putih tetap terbaca tanpa menutup sebagian video */}
          <div className="absolute inset-0 bg-ink/65" />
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
            data-pinned={pinned}
            className={cx(
              "group/track gutter",
              pinned ? "relative flex w-max items-stretch gap-5 md:gap-8 xl:gap-12" : "grid gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-4",
            )}
          >
            {/* di HP lebar judul dibatasi agar ujung kartu pertama mengintip: tanda bahwa isinya bergeser */}
            {docked ? null : (
              <div ref={leadRef} className={pinned ? "will-change-transform mr-[clamp(1rem,6vw,7rem)] w-[min(36rem,76vw)] shrink-0 self-center" : "col-span-full mb-8 max-w-2xl"}>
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
                className={cx(
                  "relative",
                  pinned && "w-[min(26rem,calc(100vw-5rem))] shrink-0 origin-bottom will-change-transform md:w-[clamp(24rem,36vw,32rem)]",
                )}
              >
                {item}
                {/* bayangan kartu yang tertumpuk, diatur update */}
                <div
                  ref={(el) => {
                    shadeRefs.current[i] = el;
                  }}
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-[var(--radius-card)] bg-ink opacity-0"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
