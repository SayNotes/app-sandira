"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "@/components/ui";

export interface StackCard {
  seq: number;
  title: string;
  /** Label status; di HP pindah ke bawah kartu agar judul muat sebaris. */
  badge: ReactNode;
  body: ReactNode;
  footer: ReactNode;
}

/** Lama satu kartu di depan sebelum berganti, dan lama kartu depan bergeser keluar. */
const HOLD_MS = 3600;
const EXIT_MS = 640;

const EASE_IN_PLACE = "transform 800ms cubic-bezier(0.22,1,0.36,1)";
const TRANSITION = {
  leaving: "transform 620ms cubic-bezier(0.5,0,0.3,1), opacity 240ms ease 360ms",
  /** Kartu yang baru keluar langsung pindah ke posisi belakang (tanpa gerak), lalu hanya muncul perlahan. */
  back: "opacity 500ms ease",
  stacked: EASE_IN_PLACE,
};

/**
 * Catatan yang saling mengunci sebagai lembar bertumpuk: kartu depan bergeser ke kanan, dua di belakangnya maju,
 * lalu kartu itu kembali dari belakang. Berputar terus selama terlihat.
 *
 * Hemat kerja: hanya transform & opacity yang bergerak (dikerjakan GPU lewat transition CSS, tanpa JS per frame), dan
 * komponen ini dirender dua kali per pergantian saja. Di luar layar, di tab lain, atau saat kursor/fokus ada di
 * tumpukan, tidak ada pewaktu yang berjalan. Gerak dikurangi: diam, kartu belakang tetap bisa dipilih.
 */
export function RecordStack({ cards }: { cards: StackCard[] }) {
  const n = cards.length;
  const rootRef = useRef<HTMLDivElement>(null);
  const [front, setFront] = useState(0);
  const [leaving, setLeaving] = useState(false);
  /** Kartu yang dipilih pengunjung; tumpukan maju terus sampai kartu ini di depan. */
  const [target, setTarget] = useState<number | null>(null);
  const [visible, setVisible] = useState(false);
  const [held, setHeld] = useState(false);
  const [calm, setCalm] = useState(true);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setCalm(mq.matches);
    syncMotion();
    mq.addEventListener("change", syncMotion);
    let onScreen = false;
    const sync = () => setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen = Boolean(entry?.isIntersecting);
        // Jeda karena sentuhan atau pilihan berakhir begitu tumpukan ditinggalkan.
        if (!onScreen) setHeld(false);
        sync();
      },
      { threshold: 0.35 },
    );
    observer.observe(root);
    document.addEventListener("visibilitychange", sync);
    return () => {
      mq.removeEventListener("change", syncMotion);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const seeking = target !== null;
  const running = visible && !calm && !held;

  useEffect(() => {
    if (leaving) {
      const timer = window.setTimeout(() => {
        const next = (front + 1) % n;
        setFront(next);
        setLeaving(false);
        if (next === target) setTarget(null);
      }, EXIT_MS);
      return () => window.clearTimeout(timer);
    }
    if (!seeking && !running) return;
    const timer = window.setTimeout(() => setLeaving(true), seeking ? 60 : HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [leaving, seeking, running, front, target, n]);

  const pick = (index: number) => {
    setHeld(true);
    if (calm) setFront(index);
    else if (index !== front) setTarget(index);
  };

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label="Contoh catatan yang saling mengunci"
      // Satu sel grid untuk semua kartu: tinggi tumpukan mengikuti kartu tertinggi, jadi teks besar tidak terpotong.
      className="grid pt-[calc(var(--step-y)*2)] pl-[calc(var(--step-x)*2)] [--step-x:0.75rem] [--step-y:3.25rem] sm:[--step-x:2.25rem] sm:[--step-y:4.25rem] xl:[--step-x:3rem]"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        setHeld(false);
        setTarget(null);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false);
      }}
    >
      {cards.map((card, i) => {
        const depth = (i - front + n) % n;
        const exits = leaving && depth === 0;
        const place = leaving && !exits ? depth - 1 : depth;
        const style: CSSProperties = {
          zIndex: exits ? n + 1 : n - place,
          opacity: exits ? 0 : 1,
          transform: exits
            ? "translate3d(calc(100% + 6rem),1.5rem,0) rotate(5deg)"
            : `translate3d(calc(var(--step-x)*${-place}),calc(var(--step-y)*${-place}),0)`,
          transition: calm ? undefined : exits ? TRANSITION.leaving : place === n - 1 ? TRANSITION.back : TRANSITION.stacked,
        };
        return (
          <article
            key={card.seq}
            style={style}
            className={cx(
              "relative isolate col-start-1 row-start-1 flex flex-col overflow-hidden rounded-[20px] bg-white px-4 pb-4 text-ink sm:px-7 sm:pb-6",
              "shadow-[-10px_-6px_36px_-14px_rgb(11_31_51/0.55)]",
              visible && !calm && "will-change-transform",
            )}
          >
            {/* Kartu belakang makin biru lewat opacity lapisan ini, bukan animasi warna latar. */}
            <span aria-hidden className="absolute inset-0 -z-10 bg-sky-100 transition-opacity duration-500 motion-reduce:transition-none" style={{ opacity: place / (n - 1) }} />
            <header className="flex h-[var(--step-y)] shrink-0 items-center justify-between gap-3">
              <h3 className="text-sm font-semibold sm:text-base">
                <span className="num mr-2 text-ink-soft">#{card.seq}</span>
                {card.title}
              </h3>
              <span className="max-sm:hidden">{card.badge}</span>
            </header>
            <div
              className="flex flex-1 flex-col border-t border-line pt-4 transition-opacity duration-400 motion-reduce:transition-none sm:pt-5"
              style={{ opacity: place === 0 ? 1 : 0 }}
            >
              {card.body}
              <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-4">
                {card.footer}
                <span className="sm:hidden">{card.badge}</span>
              </div>
            </div>
            <button
              type="button"
              aria-label={`Tampilkan catatan #${card.seq} di depan`}
              aria-current={place === 0 ? "true" : undefined}
              onClick={() => pick(i)}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHeld(true)}
              className={cx(
                "absolute inset-0 rounded-[20px] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-sky-700",
                place === 0 && "pointer-events-none",
              )}
            />
          </article>
        );
      })}
    </div>
  );
}
