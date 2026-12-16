"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GitCompareArrows, Lock, Pause, Play, Vote } from "lucide-react";
import type { DiffStatus } from "@sandira/shared/enums";
import { formatRupiah, formatSignedPct } from "@/lib/format";
import { DIFF_STYLE, StatusChip, cx } from "@/components/ui";

export type SimulationRow = {
  id: string;
  status: DiffStatus;
  deltaPct: number | null;
  /** `startIndex`: urutan usulan saat dicatat, sebelum ada suara masuk. */
  v1: { title: string; budget: number; votes: number; startIndex: number } | null;
  v2: { title: string; budget: number } | null;
};

type Phase = "vote" | "lock" | "compare" | "done";

/* Durasi tiap babak (ms). Satu putaran = VOTE + LOCK + lama perbandingan + HOLD. */
const VOTE_MS = 4200;
const LOCK_MS = 1300;
const HOLD_MS = 4000;
const FIRST_HOLD_MS = 1500;
/** Simulasi mulai setelah halaman diam selama ini. */
const SCROLL_REST_MS = 150;
/** Jeda antar baris saat dibandingkan, ditambah waktu baris terakhir menyelesaikan geraknya. */
const ROW_STEP = 260;
const ROW_TAIL = 1300;
/** Jam simulasi berdetak tiap TICK_MS, gerak di antaranya dihaluskan CSS. Angka suara bertambah tiap detak; peringkat disusun ulang tiap RANK_EVERY detak agar tetap bisa diikuti mata. */
const TICK_MS = 120;
const TICKS = VOTE_MS / TICK_MS;
const RANK_EVERY = 5;
/** Laju masuknya suara tiap baris (pangkat kurva): < 1 ramai di awal, > 1 ramai di akhir, jadi peringkat saling menyalip. */
const PACE = [1.7, 0.75, 1.3, 2.1, 0.6, 0.9, 1.5, 0.55, 1.1];

const STEPS = [
  { phase: "vote", label: "Warga memilih", icon: Vote },
  { phase: "lock", label: "Suara dikunci", icon: Lock },
  { phase: "compare", label: "Dibandingkan", icon: GitCompareArrows },
] as const;

/** Gerak tiap bagian baris saat babak "compare" (keyframes diff-* di globals.css). Tanpa `data-reveal` baris tampil biasa. */
const HIDE = "group-data-[reveal=wait]/row:opacity-0 group-data-[reveal=wait]/row:transition-opacity group-data-[reveal=wait]/row:duration-300";
const REVEAL = {
  scan: "opacity-0 group-data-[reveal=play]/row:animate-diff-scan",
  strike: "opacity-0 group-data-[reveal=play]/row:animate-diff-strike",
  stamp: `${HIDE} group-data-[reveal=play]/row:animate-diff-stamp`,
  slide: `${HIDE} group-data-[reveal=play]/row:animate-diff-slide`,
  rise: `${HIDE} group-data-[reveal=play]/row:animate-diff-rise`,
};
/** Urutan dalam satu baris: pemindai (0) → status (300) → coretan & anggaran akhir (400) → selisih (560). */
const after = (ms: number) => ({ animationDelay: `calc(var(--row-delay, 0ms) + ${ms}ms)` });

function votesAt(row: SimulationRow, index: number, tick: number) {
  return row.v1 ? Math.round(row.v1.votes * Math.pow(tick / TICKS, PACE[index % PACE.length]!)) : 0;
}

/**
 * Simulasi berulang pada bagian "Perbandingan terbuka": suara warga masuk dan peringkat bergeser, hasil dikunci,
 * lalu tiap usulan dibandingkan dengan anggaran akhir. Angka akhirnya selalu data asli dari `rows`; hanya proses
 * masuknya suara yang diperagakan.
 * Berhenti sendiri di luar layar dan bisa dijeda. Tabel tampil utuh tanpa gerak bila JS belum jalan atau
 * `prefers-reduced-motion`.
 *
 * Supaya ringan: React hanya menggambar ulang saat babak berganti. Angka, batang, dan peringkat ditulis langsung ke
 * elemennya (paint), dan baris berpindah lewat `transform` tanpa mengubah urutan DOM, jadi tidak ada pergeseran layout.
 */
export function DiffSimulation({ rows }: { rows: SimulationRow[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fillRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const clock = useRef(0);
  /** Detak penyusunan peringkat yang sedang tampil. */
  const rankedAt = useRef(TICKS);

  const [enabled, setEnabled] = useState(false);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  /** `null` = tabel utuh tanpa simulasi. */
  const [phase, setPhase] = useState<Phase | null>(null);
  const running = enabled && inView && !paused;

  const doneAt = VOTE_MS + LOCK_MS + rows.length * ROW_STEP + ROW_TAIL;
  const maxVotes = Math.max(1, ...rows.map((r) => r.v1?.votes ?? 0));

  /** Tulis perolehan suara pada detak `tick`, lalu geser baris ke peringkatnya bila sudah waktunya disusun ulang. */
  const paint = useCallback(
    (tick: number) => {
      const list = listRef.current;
      if (!list) return;
      const els = Array.from(list.children) as HTMLElement[];
      rows.forEach((row, i) => {
        const el = els[i];
        if (!el || !row.v1) return;
        const votes = votesAt(row, i, tick);
        const label = el.querySelector("[data-votes]");
        if (label) label.textContent = String(votes);
        el.querySelector<HTMLElement>("[data-bar]")?.style.setProperty("transform", `scaleX(${(votes / maxVotes).toFixed(3)})`);
      });

      const rankTick = tick === TICKS ? TICKS : Math.floor(tick / RANK_EVERY) * RANK_EVERY;
      if (rankTick === rankedAt.current) return;
      rankedAt.current = rankTick;
      const order = rows.map((row, index) => ({ row, index }));
      if (rankTick !== TICKS) {
        order.sort((a, b) => {
          if (!a.row.v1 || !b.row.v1) return Number(!a.row.v1) - Number(!b.row.v1) || a.index - b.index;
          return (
            votesAt(b.row, b.index, rankTick) - votesAt(a.row, a.index, rankTick) ||
            a.row.v1.startIndex - b.row.v1.startIndex
          );
        });
      }
      // Baca semua ukuran dulu, baru menulis, agar browser tidak menghitung layout berkali-kali.
      const boxes = els.map((el) => ({ top: el.offsetTop, height: el.offsetHeight }));
      let top = boxes[0]?.top ?? 0;
      order.forEach(({ row, index }, position) => {
        const el = els[index];
        const box = boxes[index];
        if (!el || !box) return;
        const dy = top - box.top;
        top += box.height;
        const rank = el.querySelector<HTMLElement>("[data-rank]");
        if (rank && row.v1) {
          // Baris yang naik lewat di atas baris yang turun.
          el.style.zIndex = position + 1 < Number(rank.textContent) ? "1" : "0";
          rank.textContent = String(position + 1);
        }
        el.style.transform = dy === 0 ? "" : `translateY(${dy}px)`;
      });
    },
    [rows, maxVotes],
  );

  // Disiapkan baru ketika tabel mendekati layar, jadi tidak membebani saat halaman dibuka. Aktif hanya bila gerak diizinkan.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const mq = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const arm = (fresh: boolean) => {
      clock.current = fresh ? 0 : doneAt + HOLD_MS - FIRST_HOLD_MS;
      paint(fresh ? 0 : TICKS);
      for (const fill of fillRefs.current) fill?.style.setProperty("transform", fresh ? "scaleX(0)" : "none");
      setPhase(fresh ? "vote" : null);
      setEnabled(mq.matches);
    };
    const onChange = () => arm(false);
    mq.addEventListener("change", onChange);
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        near.disconnect();
        // Tabel yang sudah terlihat tidak dikosongkan mendadak: hasilnya ditahan sebentar, baru putaran pertama mulai.
        const { top, bottom } = entry.boundingClientRect;
        arm(mq.matches && (top >= window.innerHeight || bottom <= 0));
      },
      { rootMargin: "75% 0px" },
    );
    near.observe(root);
    // Mulai setelah scroll berhenti di sini: pengunjung yang hanya lewat tidak terbebani, yang berhenti melihat dari awal.
    let settle = 0;
    const waitForRest = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        window.removeEventListener("scroll", waitForRest);
        setInView(true);
      }, SCROLL_REST_MS);
    };
    const stop = () => {
      window.clearTimeout(settle);
      window.removeEventListener("scroll", waitForRest);
    };
    const view = new IntersectionObserver(
      ([entry]) => {
        stop();
        if (entry?.isIntersecting) {
          window.addEventListener("scroll", waitForRest, { passive: true });
          waitForRest();
        } else {
          setInView(false);
        }
      },
      { rootMargin: "-25% 0px" },
    );
    view.observe(root);
    return () => {
      stop();
      mq.removeEventListener("change", onChange);
      near.disconnect();
      view.disconnect();
    };
  }, [doneAt, paint]);

  // Jam simulasi: hanya maju saat berjalan, jadi jeda dan keluar layar melanjutkan dari titik yang sama.
  useEffect(() => {
    if (!running) return;
    const ends = [VOTE_MS, VOTE_MS + LOCK_MS, doneAt];
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      // Dibatasi agar tidak melompat setelah tab lama tidak dibuka.
      const before = clock.current;
      clock.current += Math.min(now - last, TICK_MS * 3);
      last = now;
      if (clock.current >= doneAt + HOLD_MS) clock.current = 0;
      const t = clock.current;
      // Selama hasil akhir ditahan tidak ada yang berubah.
      if (t >= doneAt && before >= doneAt) return;

      ends.forEach((end, i) => {
        const start = i === 0 ? 0 : ends[i - 1]!;
        const p = Math.min(1, Math.max(0, (t - start) / (end - start)));
        fillRefs.current[i]?.style.setProperty("transform", `scaleX(${p.toFixed(3)})`);
      });
      if (t < VOTE_MS) paint(Math.floor(t / TICK_MS));
      else if (before < VOTE_MS) paint(TICKS);
      if (t >= doneAt) {
        // Batang suara sudah tak terlihat: kosongkan agar putaran berikutnya tumbuh dari nol.
        for (const bar of listRef.current?.querySelectorAll<HTMLElement>("[data-bar]") ?? []) bar.style.transform = "scaleX(0)";
      }
      setPhase(t < VOTE_MS ? "vote" : t < VOTE_MS + LOCK_MS ? "lock" : t < doneAt ? "compare" : "done");
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [running, doneAt, paint]);

  const polling = phase === "vote" || phase === "lock";
  const activeStep = STEPS.findIndex((s) => s.phase === phase);

  return (
    <div ref={rootRef} className={cx(phase && !running && "[&_*]:[animation-play-state:paused]!")}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-line px-5 py-2">
        <ol className="grid w-full grid-cols-3 items-end gap-3 sm:w-auto sm:flex-1">
          {STEPS.map(({ phase: step, label, icon: Icon }, i) => (
            <li
              key={step}
              aria-current={i === activeStep ? "step" : undefined}
              className={cx("flex min-w-0 flex-col gap-1.5 text-xs font-semibold transition-colors duration-300", i === activeStep ? "text-sky-700" : "text-muted")}
            >
              <span className="flex items-center gap-1.5">
                <Icon className="hidden size-3.5 sm:block" aria-hidden />
                {label}
              </span>
              <span aria-hidden className="h-1 overflow-hidden rounded-full bg-line">
                <span
                  ref={(el) => {
                    fillRefs.current[i] = el;
                  }}
                  className="block h-full origin-left rounded-full bg-sky transition-transform duration-[120ms] ease-linear"
                />
              </span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className={cx(
            "-mr-3 ml-auto inline-flex min-h-11 min-w-24 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold text-ink-soft transition-colors hover:bg-cloud hover:text-ink",
            !enabled && "invisible",
          )}
        >
          {paused ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
          {paused ? "Putar" : "Jeda"}
          <span className="sr-only">simulasi</span>
        </button>
      </div>

      <div ref={listRef} className="relative -mb-px">
        {rows.map((row, index) => {
          const { v1, v2, status } = row;
          return (
            <div
              key={row.id}
              data-reveal={phase ? (polling ? "wait" : "play") : undefined}
              style={{ ["--row-delay" as string]: `${index * ROW_STEP}ms` }}
              className="group/row relative isolate grid grid-cols-[2.25rem_1fr] items-center gap-x-3 gap-y-2 overflow-hidden border-b border-line bg-white px-5 py-3.5 text-sm transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] md:grid-cols-[2.25rem_1fr_9.5rem_1fr_5.5rem]"
            >
              {/* perolehan suara sementara sebagai batang di belakang baris */}
              <span
                aria-hidden
                data-bar
                className={cx(
                  "pointer-events-none absolute inset-0 -z-10 origin-left bg-sky-50 transition duration-300 ease-out",
                  polling ? "opacity-100" : "opacity-0",
                )}
              />
              <span
                aria-hidden
                className={cx("pointer-events-none absolute inset-y-0 left-0 -z-10 w-1/3 border-r-2 border-sky-300 bg-linear-to-r from-transparent to-sky-100", REVEAL.scan)}
                style={after(0)}
              />
              <span className={cx("num font-mono text-xs", v1 ? "text-muted" : "text-inject")}>{v1 ? <>#<span data-rank>{index + 1}</span></> : "+"}</span>
              {v1 ? (
                <div className="min-w-0">
                  <div className="relative w-fit max-w-full">
                    <p className="truncate font-semibold">{v1.title}</p>
                    {status === "DROPPED" ? (
                      <span
                        aria-hidden
                        className={cx("pointer-events-none absolute inset-x-0 top-1/2 h-0.5 origin-left rounded-full bg-scarlet", REVEAL.strike)}
                        style={after(400)}
                      />
                    ) : null}
                  </div>
                  <p className="num text-xs text-muted">
                    {formatRupiah(v1.budget)} · <span className={cx("transition-colors duration-300", polling && "font-semibold text-sky-700")}><span data-votes>{v1.votes}</span> suara</span>
                  </p>
                </div>
              ) : (
                <p className={cx("min-w-0 text-xs text-muted/60 italic", REVEAL.slide)} style={after(400)}>
                  tidak ada di usulan warga
                </p>
              )}
              <div className="relative col-start-2 md:col-start-auto">
                {v1 ? (
                  <Lock
                    aria-hidden
                    className={cx("absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-sky-700 transition-opacity duration-300", phase === "lock" ? "opacity-100" : "opacity-0")}
                    style={{ transitionDelay: phase === "lock" ? `${index * 60}ms` : phase === "compare" ? `${index * ROW_STEP + 150}ms` : "0ms" }}
                  />
                ) : null}
                <div className={cx("w-fit", REVEAL.stamp)} style={after(300)}>
                  <StatusChip status={status} deltaPct={row.deltaPct} />
                </div>
              </div>
              <div className={cx("col-start-2 min-w-0 md:col-start-auto", !v2 && "text-muted/60", REVEAL.slide)} style={after(400)}>
                {v2 ? (
                  <>
                    <p className="truncate font-medium">{v2.title}</p>
                    <p className="num text-xs text-muted">{formatRupiah(v2.budget)}</p>
                  </>
                ) : (
                  <p className="text-xs italic">tidak masuk anggaran akhir desa</p>
                )}
              </div>
              <span
                className={cx("num col-start-2 text-xs font-semibold md:col-start-auto md:text-right", DIFF_STYLE[status].text, REVEAL.rise)}
                style={after(560)}
              >
                {row.deltaPct !== null ? formatSignedPct(row.deltaPct) : status === "DROPPED" ? "−100%" : "baru"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
