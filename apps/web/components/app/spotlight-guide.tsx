"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2, Pointer } from "lucide-react";
import { cx } from "@/components/ui";

/*
 * Panduan ala tutorial gim: layar digelapkan, satu bagian disorot, dan kotak petunjuk menempel di dekatnya.
 * Bagian yang disorot adalah elemen asli halaman (ditandai `data-guide`), jadi pengguna menekan tombol sungguhan.
 *
 * Gerak: guliran halaman, sorotan, dan kotak petunjuk memakai satu jam dan satu kurva yang sama, jadi terlihat sebagai
 * satu gerakan. Posisi ditulis langsung ke gaya elemen (bukan state React) dan lapisan gelap punya lapisan gambar
 * sendiri, sehingga isi halaman di bawahnya tidak ikut digambar ulang.
 */

export interface GuideStep {
  key: string;
  /** Nilai `data-guide` yang disorot, urut prioritas; yang pertama terlihat dipakai. Kosong = kotak di tengah layar. */
  target?: string[];
  /** Nilai `data-guide` yang ditunjuk gambar tangan. */
  pointAt?: string[];
  /** Bagian yang harus tetap terlihat walau ruangnya sempit, tanpa ditunjuk tangan (mis. dua pilihan setara). */
  keepVisible?: string[];
  /** Bagian yang disorot boleh ditekan. */
  interactive?: boolean;
  title: string;
  body: ReactNode;
  /** Pesan pengganti `body` setelah tugas di langkah ini selesai. */
  success?: ReactNode;
  /** Tanpa tombol utama, langkah maju sendiri saat bagian yang disorot ditekan. */
  primary?: { label: string; onClick: () => void; disabled?: boolean };
  secondary?: { label: string; onClick: () => void };
  /** Nomor langkah (mulai 1) dan jumlahnya; kosong di pembuka & penutup. */
  number?: number;
  total?: number;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
interface Spot {
  left: number;
  top: number;
  side: string;
}

const PAD = 8;
const GAP = 16;
const EDGE = 12;
/** Jarak ujung telunjuk dari tepi kiri ikon tangan (size-10). */
const FINGERTIP = 17;
/** Lama pindah antarlangkah dan lama kotak menyesuaikan diri di langkah yang sama (ms). */
const MOVE_MS = 520;
const SETTLE_MS = 260;
/** Sama dengan duration-300 pada tutup gelap sorotan. */
const FADE_MS = 320;
const FOCUSABLE = "a[href], button:not([disabled]), summary, select, textarea, input:not([disabled]), [tabindex]:not([tabindex='-1'])";

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(Math.max(min, max), value));
/** Berangkat dan berhenti pelan (easeInOutCubic). */
const ease = (t: number) => (t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function findVisible(names: string[] | undefined): HTMLElement | null {
  for (const name of names ?? []) {
    for (const el of document.querySelectorAll<HTMLElement>(`[data-guide="${name}"]`)) {
      if (el.getClientRects().length > 0) return el;
    }
  }
  return null;
}

/** Tepi bawah header yang menempel, supaya bagian yang disorot tidak bersembunyi di baliknya. */
function headerBottom(): number {
  return Math.max(0, document.querySelector("[data-guide-header]")?.getBoundingClientRect().bottom ?? 0);
}

/** Wadah yang digulir: isi panel samping bila sasaran ada di dalamnya, selain itu halaman. */
function scrollerOf(el: HTMLElement) {
  const inner = el.closest<HTMLElement>("[data-guide-scroll]");
  return inner
    ? {
        inner,
        top: () => inner.getBoundingClientRect().top,
        max: () => inner.scrollHeight - inner.clientHeight,
        get: () => inner.scrollTop,
        set: (y: number) => inner.scrollTo({ top: y, behavior: "instant" }),
      }
    : {
        inner: null,
        top: headerBottom,
        max: () => document.documentElement.scrollHeight - window.innerHeight,
        get: () => window.scrollY,
        set: (y: number) => window.scrollTo({ top: y, behavior: "instant" }),
      };
}

/**
 * Posisi gulir yang menaruh `el` di ruang kosong antara header dan kotak petunjuk. Posisi dicoba satu per satu
 * (tanpa sempat tergambar) karena kolom `sticky` tidak bergeser sejauh guliran, jadi tidak bisa dihitung langsung.
 * Bila ruangnya tidak cukup (HP kecil dengan huruf besar), tombol yang ditunjuk (`point`) didahulukan.
 * `rect`: letak `el` di layar setelah guliran selesai, supaya kotak petunjuk bisa langsung menuju tempat akhirnya.
 */
function findScroll(scroller: ReturnType<typeof scrollerOf>, el: HTMLElement, point: HTMLElement | null, cardHeight: number): { y: number; rect: DOMRect } {
  const start = scroller.get();
  const narrow = window.innerWidth < 768;
  const top = scroller.top() + EDGE + PAD;
  const bottom = window.innerHeight - EDGE - PAD - (narrow ? cardHeight + GAP : 0);
  const hidden = (r: DOMRect) => Math.max(0, top - r.top) + Math.max(0, r.bottom - bottom);
  const miss = () => hidden(el.getBoundingClientRect()) + (point ? hidden(point.getBoundingClientRect()) * 100 : 0);
  let best = { y: start, miss: miss() };
  if (best.miss === 0) return { y: start, rect: el.getBoundingClientRect() };
  const max = Math.max(0, scroller.max());
  for (let y = 0; y <= max + 39; y += 40) {
    const at = Math.min(y, max);
    scroller.set(at);
    const m = miss();
    if (m < best.miss || (m === best.miss && Math.abs(at - start) < Math.abs(best.y - start))) best = { y: at, miss: m };
  }
  scroller.set(best.y);
  const rect = el.getBoundingClientRect();
  scroller.set(start);
  return { y: best.y, rect };
}

/** Kotak petunjuk: bawah, atas, kiri, atau kanan sorotan; bila tidak ada yang muat, di tepi yang tidak menutupi tombol. */
function placeCard(hole: Box | null, point: DOMRect | null, w: number, h: number): Spot {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!hole) return { left: (vw - w) / 2, top: Math.max(EDGE, (vh - h) / 2), side: "center" };
  const right = hole.left + hole.width;
  const bottom = hole.top + hole.height;
  const left = clamp(hole.left + hole.width / 2 - w / 2, EDGE, vw - w - EDGE);
  const sideTop = clamp(hole.top + hole.height / 2 - h / 2, EDGE, vh - h - EDGE);
  if (bottom + GAP + h + EDGE <= vh) return { left, top: Math.max(EDGE, bottom + GAP), side: "below" };
  if (hole.top - GAP - h >= EDGE) return { left, top: hole.top - GAP - h, side: "above" };
  if (hole.left - GAP - w >= EDGE) return { left: hole.left - GAP - w, top: sideTop, side: "left" };
  if (right + GAP + w + EDGE <= vw) return { left: right + GAP, top: sideTop, side: "right" };
  const low = vh - h - EDGE;
  return point && point.bottom > low && point.top < vh ? { left, top: EDGE, side: "top" } : { left, top: low, side: "bottom" };
}

/**
 * `waiting`: pekerjaan sedang berjalan atau halaman sedang berpindah. Kotak tetap di tempatnya dengan pesan tunggu,
 * jadi layar tidak berkedip di antara dua halaman.
 */
export function SpotlightGuide({
  step,
  waiting,
  blocked,
  closing,
  onBack,
  onSkip,
}: {
  step: GuideStep;
  waiting: string | null;
  /** Pekerjaan baru saja dimulai: tombol dikunci, pesan tunggu belum perlu tampil. */
  blocked: boolean;
  closing: boolean;
  onBack?: () => void;
  onSkip: () => void;
}) {
  const titleId = useId();
  const bodyId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const holeRef = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const wallsRef = useRef<HTMLDivElement>(null);
  /** Posisi terakhir yang tergambar; titik berangkat gerakan berikutnya. */
  const drawn = useRef<{ hole: Box | null; card: { left: number; top: number } | null }>({ hole: null, card: null });
  const live = useRef({ step, waiting: waiting !== null, blocked, onSkip });
  useEffect(() => {
    live.current = { step, waiting: waiting !== null, blocked, onSkip };
  });

  useEffect(() => {
    const card = cardRef.current!;
    const hole = holeRef.current!;
    const hand = handRef.current!;
    const walls = [...wallsRef.current!.children] as HTMLElement[];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let target: HTMLElement | null = null;
    let scroll: { to: ReturnType<typeof scrollerOf>; from: number; by: number; rect: DOMRect } | null = null;
    let padded: HTMLElement | null = null;
    let holeGap: Box | null = null;
    let cardGap: { left: number; top: number } | null = null;
    let moveAt = performance.now();
    let cardAt = moveAt;
    let cardMs = MOVE_MS;
    let lastSpot: { side: string; height: number } | null = null;
    let darkAt = moveAt;
    let first = true;
    let raf = 0;

    card.focus({ preventScroll: true });

    // Pengguna yang menggulir sendiri selalu menang atas guliran otomatis.
    const stopScroll = () => {
      scroll = null;
    };
    window.addEventListener("wheel", stopScroll, { passive: true });
    window.addEventListener("touchmove", stopScroll, { passive: true });

    const tick = (now: number) => {
      const { step: current, waiting: paused, blocked: locked } = live.current;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cw = card.offsetWidth;
      const ch = card.offsetHeight;
      const point = paused ? null : findVisible(current.pointAt);
      const key = point ?? (paused ? null : findVisible(current.keepVisible));

      // Saat menunggu, sorotan ditahan di tempat terakhir dan ditutup gelap.
      const el = paused ? null : findVisible(current.target);
      if (el && el !== target) {
        target = el;
        const to = scrollerOf(el);
        // Ruang tambahan supaya isi panel paling bawah bisa digulir ke atas kotak petunjuk di HP.
        if (to.inner && vw < 768 && !padded) {
          padded = to.inner;
          padded.style.paddingBottom = `${ch + GAP}px`;
        }
        const from = to.get();
        const { y, rect } = findScroll(to, el, key, ch);
        scroll = Math.abs(y - from) > 1 ? { to, from, by: y - from, rect } : null;
        moveAt = now;
        holeGap = null;
      }

      const p = still ? 1 : ease(clamp((now - moveAt) / MOVE_MS, 0, 1));
      const before = el?.getBoundingClientRect();
      if (scroll) {
        scroll.to.set(scroll.from + scroll.by * p);
        if (p === 1) scroll = null;
      }

      let goal: Box | null = null;
      let rest: Box | null = null; // letak sorotan setelah guliran selesai
      if (el && before) {
        const lid = scrollerOf(el).top();
        const frame = (r: DOMRect): Box => {
          // Bagian yang tergulir ke balik header: sorotan mulai di bawah header, supaya menu tidak ikut terang & tertekan.
          const top = Math.max(lid, r.top - PAD);
          const bottom = r.bottom + PAD;
          // Bagian yang lebih tinggi dari layar: tutup bingkainya di tepi bawah layar.
          const floor = current.interactive ? bottom : Math.min(bottom, vh - EDGE);
          return { left: r.left - PAD, top, width: r.width + PAD * 2, height: Math.max(0, floor - top) };
        };
        goal = frame(el.getBoundingClientRect());
        rest = scroll ? frame(scroll.rect) : goal;

        const was = drawn.current.hole ?? goal;
        holeGap ??= { left: was.left - goal.left, top: was.top - goal.top, width: was.width - goal.width, height: was.height - goal.height };
        const k = 1 - p;
        const box = {
          left: goal.left + holeGap.left * k,
          top: goal.top + holeGap.top * k,
          width: Math.max(0, goal.width + holeGap.width * k),
          height: Math.max(0, goal.height + holeGap.height * k),
        };
        drawn.current.hole = box;
        hole.style.transform = `translate3d(${box.left}px, ${box.top}px, 0)`;
        hole.style.width = `${box.width}px`;
        hole.style.height = `${box.height}px`;
      }
      const lit = String(goal !== null);
      if (hole.dataset.lit !== lit) {
        hole.dataset.lit = lit;
        darkAt = now;
      }
      // Setelah padam, lubangnya dirapatkan supaya tepinya tidak membekas sebagai garis tipis.
      if (!goal && now - darkAt > FADE_MS) hole.style.width = hole.style.height = "0px";

      // Empat dinding tak terlihat di sekeliling sorotan menahan klik ke bagian yang gelap.
      const open = goal && current.interactive && !locked ? goal : { left: 0, top: 0, width: 0, height: 0 };
      const sides: Array<[number, number, number, number]> = [
        [0, 0, vw, open.top],
        [0, open.top + open.height, vw, vh - open.top - open.height],
        [0, open.top, open.left, open.height],
        [open.left + open.width, open.top, vw - open.left - open.width, open.height],
      ];
      walls.forEach((wall, i) => {
        const css = sides[i]!.map((n) => `${Math.max(0, Math.round(n))}px`).join(" ");
        if (wall.dataset.at === css) return;
        wall.dataset.at = css;
        const [left, top, width, height] = css.split(" ") as [string, string, string, string];
        Object.assign(wall.style, { left, top, width, height });
      });

      // Kotak petunjuk ikut meluncur. Saat tinggi atau sisinya berubah di langkah yang sama, ia bergeser, bukan melompat.
      const tip = point?.getBoundingClientRect() ?? null;
      const spot = goal || !paused ? placeCard(rest, scroll ? null : (key?.getBoundingClientRect() ?? null), cw, ch) : null;
      if (spot) {
        const was = drawn.current.card ?? spot;
        if (first) {
          cardGap = { left: was.left - spot.left, top: was.top - spot.top };
          cardAt = now;
          moveAt = Math.max(moveAt, now);
          first = false;
        } else if (lastSpot && (lastSpot.side !== spot.side || Math.abs(lastSpot.height - ch) > 1)) {
          cardGap = { left: was.left - spot.left, top: was.top - spot.top };
          cardMs = Math.max(SETTLE_MS, cardMs - (now - cardAt));
          cardAt = now;
        }
        lastSpot = { side: spot.side, height: ch };
        const k = still ? 0 : 1 - ease(clamp((now - cardAt) / cardMs, 0, 1));
        const at = { left: spot.left + (cardGap?.left ?? 0) * k, top: spot.top + (cardGap?.top ?? 0) * k };
        drawn.current.card = at;
        card.style.transform = `translate3d(${at.left}px, ${at.top}px, 0)`;
      }

      // Tangan baru muncul setelah sorotan sampai. Ujung jari jatuh di tengah kotak angka; pada tombol lebar digeser ke
      // kanan supaya tulisannya tetap terbaca.
      hand.style.opacity = tip && p === 1 ? "1" : "0";
      if (tip) hand.style.transform = `translate3d(${tip.left + tip.width * (tip.width > 120 ? 0.86 : 0.5) - FINGERTIP}px, ${tip.top + tip.height * 0.5}px, 0)`;

      raf = requestAnimationFrame(tick);
    };
    tick(performance.now());
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("wheel", stopScroll);
      window.removeEventListener("touchmove", stopScroll);
      if (padded) padded.style.paddingBottom = "";
    };
  }, [step.key]);

  // Tab hanya berputar di kotak petunjuk dan bagian yang disorot; Esc menutup panduan (bukan panel di belakangnya).
  useEffect(() => {
    if (closing) return;
    const onKey = (e: KeyboardEvent) => {
      const { step: current, waiting: paused, onSkip: skip } = live.current;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        skip();
        return;
      }
      if (e.key !== "Tab") return;
      const areas = [current.interactive && !paused ? findVisible(current.target) : null, cardRef.current];
      const stops = areas.flatMap((area) =>
        area ? [area, ...area.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.matches(FOCUSABLE) && n.getClientRects().length > 0) : [],
      );
      e.preventDefault();
      if (stops.length === 0) return;
      const i = stops.indexOf(document.activeElement as HTMLElement);
      const next = i === -1 ? (e.shiftKey ? stops.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length;
      stops[next]!.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [closing]);

  const { number, total = 0 } = step;
  return createPortal(
    <div className={cx("relative z-[80] transition-opacity duration-200 print:hidden", closing ? "pointer-events-none opacity-0 [&_*]:pointer-events-none!" : "animate-guide-in")}>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[80] overflow-hidden [contain:strict] will-change-transform">
        <div ref={holeRef} data-lit="false" className="group absolute top-0 left-0 rounded-2xl shadow-[0_0_0_300vmax_rgb(11_31_51/0.68)]">
          {/* Tutup gelap: dipakai saat tidak ada yang disorot, supaya sorotan padam perlahan, bukan menghilang. */}
          <span className="absolute inset-0 rounded-2xl bg-ink/[0.68] transition-opacity duration-300 group-data-[lit=true]:opacity-0" />
          <span className="absolute inset-0 rounded-2xl opacity-0 ring-[3px] ring-white transition-opacity duration-300 group-data-[lit=true]:opacity-100" />
          <span className="absolute -inset-1.5 hidden animate-guide-pulse rounded-[1.375rem] ring-[3px] ring-sky-300 group-data-[lit=true]:block motion-reduce:hidden!" />
        </div>
      </div>
      <div ref={wallsRef} aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="fixed z-[80]" />
        ))}
      </div>
      <div ref={handRef} aria-hidden className="pointer-events-none fixed top-0 left-0 z-[81] opacity-0 transition-opacity duration-200 will-change-transform">
        <Pointer className="size-10 animate-guide-tap fill-white text-ink drop-shadow-[0_4px_10px_rgb(11_31_51/0.45)]" strokeWidth={1.75} />
      </div>

      <div
        ref={cardRef}
        role="dialog"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        aria-busy={waiting !== null}
        tabIndex={-1}
        className={cx("fixed top-0 left-0 z-[82] max-h-[calc(100svh-1.5rem)] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto rounded-[var(--radius-card)] bg-white p-5 text-ink shadow-lift outline-none will-change-transform", blocked && "pointer-events-none")}
      >
        {waiting !== null ? (
          <p id={titleId} role="status" className="flex min-h-12 animate-guide-in items-center gap-3 text-base font-semibold">
            <Loader2 className="size-6 animate-spin text-sky" /> {waiting}
          </p>
        ) : (
          <div key={step.key} className="animate-guide-in">
            {number ? (
              <div className="mb-2 flex min-h-6 items-center justify-between gap-4">
                <div className="flex items-center gap-1.5" role="img" aria-label={`Langkah ${number} dari ${total}`}>
                  {Array.from({ length: total }, (_, i) => (
                    <span key={i} className={cx("h-2 rounded-full", i + 1 === number ? "w-7 bg-sky" : i < number ? "w-2 bg-sky" : "w-2 bg-line-strong")} />
                  ))}
                </div>
                <button type="button" onClick={onSkip} className="-my-2 -mr-2 min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold whitespace-nowrap text-muted hover:text-ink">
                  Lewati panduan
                </button>
              </div>
            ) : null}
            <h2 id={titleId} className="text-xl leading-snug font-bold tracking-tight text-balance">
              {step.title}
            </h2>
            <div id={bodyId} aria-live="polite" className="mt-1.5 text-base leading-relaxed text-ink-soft">
              {step.success ? (
                <span className="flex animate-guide-in items-start gap-2 font-semibold text-ok">
                  <Check className="mt-1 size-5" strokeWidth={3} /> <span>{step.success}</span>
                </span>
              ) : (
                step.body
              )}
            </div>
            {step.primary || step.secondary || onBack ? (
              <div className="mt-4 flex items-center justify-between gap-3">
                {step.secondary || onBack ? (
                  <button
                    type="button"
                    onClick={step.secondary?.onClick ?? onBack}
                    className="-ml-2 min-h-12 rounded-full px-3 text-left text-base leading-tight font-semibold text-sky-700 hover:bg-sky-50"
                  >
                    {step.secondary?.label ?? "Kembali"}
                  </button>
                ) : (
                  <span />
                )}
                {step.primary ? (
                  <button
                    type="button"
                    onClick={step.primary.onClick}
                    disabled={step.primary.disabled}
                    className="min-h-12 rounded-full bg-ink px-6 py-2 text-base leading-tight font-semibold text-white transition hover:bg-ink-soft active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
                  >
                    {step.primary.label}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
