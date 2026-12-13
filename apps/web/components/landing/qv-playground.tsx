"use client";

import { useMemo, useState } from "react";
import { cx } from "@/components/ui";

const SAMPLE = [
  { id: "a", code: "01", title: "Perbaikan Drainase RW 03" },
  { id: "b", code: "02", title: "Renovasi Posyandu Melati" },
  { id: "c", code: "03", title: "Paving Jalan Tani Dusun II" },
  { id: "d", code: "04", title: "Lampu Jalan Surya RW 05" },
] as const;

const INITIAL_VOTES: Record<string, number> = { a: 6, b: 5, c: 3, d: 1 };
const QUOTA = 100;
const MAX_VOTES = 10;
const CURVE_STEPS = [1, 2, 3, 4, 5, 6] as const;

export function DualDotMark({ className }: { className?: string }) {
  return (
    <svg width="26" height="13" viewBox="0 0 26 13" fill="none" aria-hidden="true" className={className}>
      <circle cx="6.5" cy="6.5" r="5.5" fill="currentColor" />
      <circle cx="19.5" cy="6.5" r="4.5" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function QvPlayground() {
  const [votes, setVotes] = useState<Record<string, number>>(INITIAL_VOTES);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string>("a");

  const used = useMemo(() => Object.values(votes).reduce((s, v) => s + v * v, 0), [votes]);
  const remaining = QUOTA - used;

  const previewExtra = useMemo(() => {
    if (!hoveredId) return 0;
    const cur = votes[hoveredId] ?? 0;
    const cost = 2 * cur + 1;
    return cur < MAX_VOTES && cost <= remaining ? cost : 0;
  }, [hoveredId, votes, remaining]);

  const hoveredItem = hoveredId ? SAMPLE.find((s) => s.id === hoveredId) ?? null : null;
  const highlightedVotes = votes[hoveredId ?? activeId] ?? 0;

  const setDirect = (id: string, nextVal: number) => {
    setActiveId(id);
    setVotes((prev) => {
      const cur = prev[id] ?? 0;
      const next = Math.max(0, Math.min(MAX_VOTES, nextVal));
      const projected = Object.values(prev).reduce((s, v) => s + v * v, 0) - cur * cur + next * next;
      if (projected > QUOTA) return prev;
      return { ...prev, [id]: next };
    });
  };

  const step = (id: string, delta: number) => setDirect(id, (votes[id] ?? 0) + delta);

  return (
    <div className="bg-frame p-3 sm:p-4">
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* Modul Kiri Atas: Putih Tajam — Pengatur 100 Poin Keluarga */}
        <div className="flex flex-col justify-between gap-6 bg-white p-6 text-charcoal sm:p-8 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-4">
              <DualDotMark className="text-charcoal" />
              <h2 className="text-[clamp(1.85rem,3.4vw,2.75rem)] leading-[1.02] font-normal tracking-[-0.035em] text-charcoal">
                Bagikan 100 poin
                <br />
                suara keluarga.
              </h2>
            </div>
            <div className="text-right font-mono">
              <span className="block text-xs text-cobalt">Jatah 1 KK</span>
              <span className="num mt-0.5 block text-2xl font-normal tracking-tight text-charcoal sm:text-3xl">
                {remaining} tersisa
              </span>
            </div>
          </div>

          <div className="divide-y divide-frame border-y border-frame">
            {SAMPLE.map((item) => {
              const v = votes[item.id] ?? 0;
              const pts = v * v;
              const nextCost = 2 * v + 1;
              const canAdd = v < MAX_VOTES && nextCost <= remaining;
              const maxAffordable = remaining + pts;

              return (
                <div key={item.id} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-baseline gap-2.5">
                      <span className="num font-mono text-xs text-cobalt">{item.code}</span>
                      <h3 className="truncate text-base font-medium tracking-[-0.015em] text-charcoal">{item.title}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <div className="flex items-center gap-1" role="group" aria-label={`Titik suara ${item.title}`}>
                        {Array.from({ length: MAX_VOTES }, (_, idx) => {
                          const target = idx + 1;
                          const cost = target * target;
                          const filled = target <= v;
                          const isNext = target === v + 1 && canAdd;
                          const affordable = cost <= maxAffordable;
                          return (
                            <button
                              key={target}
                              type="button"
                              disabled={!affordable && !filled}
                              aria-label={`${target} suara (${cost} poin) untuk ${item.title}`}
                              title={target === v ? `Kurangi ke ${target - 1} suara` : `${target} suara (${cost} poin)`}
                              onClick={() => setDirect(item.id, target === v ? target - 1 : target)}
                              className="flex size-5 items-center justify-center disabled:cursor-not-allowed"
                            >
                              <span
                                className={cx(
                                  "block rounded-full transition-all",
                                  filled
                                    ? "size-2.5 bg-cobalt"
                                    : isNext
                                      ? "size-2.5 border-[1.5px] border-cobalt"
                                      : affordable
                                        ? "size-1.5 bg-charcoal/35 hover:size-2 hover:bg-cobalt"
                                        : "size-1 bg-charcoal/15",
                                )}
                              />
                            </button>
                          );
                        })}
                      </div>
                      <span className="num font-mono text-xs text-muted">
                        {pts} poin {canAdd ? `/ +${nextCost} berikutnya` : v >= MAX_VOTES ? "/ batas maks" : "/ sisa tak cukup"}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center self-end border border-charcoal/20 sm:self-center">
                    <button
                      type="button"
                      aria-label={`Kurangi suara ${item.title}`}
                      onClick={() => step(item.id, -1)}
                      disabled={v === 0}
                      className="flex size-10 items-center justify-center font-mono text-base text-charcoal transition hover:bg-cloud disabled:opacity-25"
                    >
                      −
                    </button>
                    <span className="num flex size-10 items-center justify-center border-x border-charcoal/20 bg-cloud/60 font-mono text-base font-semibold text-charcoal">
                      {v}
                    </span>
                    <button
                      type="button"
                      aria-label={`Tambah suara ${item.title}`}
                      onMouseEnter={() => setHoveredId(item.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onFocus={() => setHoveredId(item.id)}
                      onBlur={() => setHoveredId(null)}
                      onClick={() => step(item.id, 1)}
                      disabled={!canAdd}
                      className="flex size-10 items-center justify-center bg-charcoal font-mono text-base text-white transition hover:bg-cobalt disabled:bg-frame disabled:text-muted"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-xs text-muted">
            <span>Sorot tombol [+] untuk melihat tambahan titik ○</span>
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => {
                  setHoveredId(null);
                  setVotes({ a: 0, b: 0, c: 0, d: 0 });
                }}
                className="underline hover:text-charcoal"
              >
                Nolkan
              </button>
              <button
                type="button"
                onClick={() => {
                  setHoveredId(null);
                  setVotes(INITIAL_VOTES);
                }}
                className="text-cobalt underline hover:text-charcoal"
              >
                Contoh awal
              </button>
            </div>
          </div>
        </div>

        {/* Modul Kanan Atas: Cobalt Elektrik — Matriks 10×10 (100 Titik Presisi) */}
        <div className="flex flex-col justify-between gap-6 bg-cobalt p-6 text-white sm:p-8 lg:col-span-5">
          <div className="flex items-start justify-between gap-4">
            <p className="max-w-xs font-mono text-xs leading-relaxed text-white/90" aria-live="polite">
              {hoveredItem && previewExtra > 0
                ? `Sorot +1 suara (${hoveredItem.title}): cincin ○ menunjukkan +${previewExtra} poin yang dibutuhkan.`
                : `${used} titik padat (●) terpakai dari ${QUOTA} jatah poin keluarga. Tersisa ${remaining} titik bebas (·).`}
            </p>
            <span className="num shrink-0 font-mono text-xl font-semibold">
              {used}/{QUOTA}
            </span>
          </div>

          <div
            className="grid grid-cols-10 gap-1.5 py-2"
            role="img"
            aria-label={`${used} dari ${QUOTA} poin suara terpakai, tersisa ${remaining} poin`}
          >
            {Array.from({ length: QUOTA }, (_, idx) => {
              const row = Math.floor(idx / 10);
              const col = idx % 10;
              const seqFromBottom = (9 - row) * 10 + col;
              const isFilled = seqFromBottom < used;
              const isRing = !isFilled && seqFromBottom < used + previewExtra;
              return (
                <span key={idx} className="flex aspect-square items-center justify-center">
                  {isFilled ? (
                    <span className="block size-2.5 rounded-full bg-white transition-transform duration-200 sm:size-3" />
                  ) : isRing ? (
                    <span className="block size-2.5 rounded-full border-2 border-white sm:size-3" />
                  ) : (
                    <span className="block size-1 rounded-full bg-white/40" />
                  )}
                </span>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-3 font-mono text-xs text-white/85">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-full bg-white" /> Terpakai
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-full border-2 border-white" /> +1 Suara
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block size-1.5 rounded-full bg-white/45" /> Tersisa
            </span>
          </div>
        </div>

        {/* Modul Kiri Bawah: Arang Matte — Aturan Adil Tanpa Dominasi */}
        <div className="flex flex-col justify-between gap-5 bg-charcoal p-6 text-white sm:p-7 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-2xl font-normal tracking-[-0.03em] sm:text-3xl">Cara memilih yang adil.</h3>
            <DualDotMark className="text-white/80" />
          </div>
          <div className="grid gap-4 font-mono text-xs leading-relaxed text-white/75 sm:grid-cols-2">
            <p>
              Makin banyak suara ditumpuk pada satu usulan, makin banyak poin yang dipakai supaya satu kelompok tidak memborong semua anggaran.
            </p>
            <p>
              Pilihan masih bebas diubah selama pemilihan dibuka, dan setiap keluarga mendapat kode tanda terima tanpa pernah mencatat NIK.
            </p>
          </div>
        </div>

        {/* Modul Kanan Bawah: Putih Tajam — Kurva Titik Kuadratik */}
        <div className="flex flex-col justify-between gap-5 bg-white p-6 text-charcoal sm:flex-row sm:items-end sm:p-7 lg:col-span-5">
          <div className="space-y-1.5">
            <span className="block font-mono text-xs text-cobalt">Skala poin</span>
            <p className="text-2xl leading-[1.05] font-normal tracking-[-0.03em] text-charcoal">
              Makin kuat,
              <br />
              makin menanjak.
            </p>
            <p className="font-mono text-xs text-muted">s = suara, p = poin</p>
          </div>

          <div className="grid grid-cols-6 gap-2.5 self-stretch sm:self-auto" aria-label="Tangga poin suara 1 sampai 6">
            {CURVE_STEPS.map((s) => {
              const p = s * s;
              const current = highlightedVotes === s;
              return (
                <div key={s} className="flex flex-col items-center gap-1.5">
                  <div className="flex h-14 w-5 flex-col items-center justify-end">
                    <span
                      style={{ marginBottom: `${Math.round((p / 36) * 42)}px` }}
                      className={cx(
                        "block rounded-full transition-all",
                        current ? "size-3 border-2 border-cobalt bg-white" : "size-2 bg-cobalt",
                      )}
                    />
                  </div>
                  <span className={cx("num font-mono text-xs font-semibold", current ? "text-cobalt" : "text-charcoal")}>
                    {p}p
                  </span>
                  <span className="num font-mono text-xs text-muted">{s}s</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
