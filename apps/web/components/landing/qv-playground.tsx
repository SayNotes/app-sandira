"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { cx } from "@/components/ui";

const SAMPLE = [
  { id: "a", title: "Perbaikan Drainase RW 03", loc: "RW 03" },
  { id: "b", title: "Renovasi Posyandu Melati", loc: "Desa" },
  { id: "c", title: "Paving Jalan Tani Dusun II", loc: "Dusun II" },
  { id: "d", title: "Lampu Jalan Surya RW 05", loc: "RW 05" },
] as const;

const INITIAL_VOTES: Record<string, number> = { a: 6, b: 5, c: 3, d: 1 };
const QUOTA = 100;
const MAX_VOTES = 10;
const SCALE_STEPS = [1, 2, 3, 4, 5] as const;

export function QvPlayground() {
  const [votes, setVotes] = useState<Record<string, number>>(INITIAL_VOTES);
  const [preview, setPreview] = useState<{ id: string; target: number } | null>(null);
  const [activeId, setActiveId] = useState<string>("a");

  const used = useMemo(() => Object.values(votes).reduce((s, v) => s + v * v, 0), [votes]);
  const remaining = QUOTA - used;

  const previewExtra = useMemo(() => {
    if (!preview) return 0;
    const cur = votes[preview.id] ?? 0;
    if (preview.target <= cur || preview.target > MAX_VOTES) return 0;
    const extra = preview.target * preview.target - cur * cur;
    return extra <= remaining ? extra : 0;
  }, [preview, votes, remaining]);

  const previewItem = preview ? (SAMPLE.find((s) => s.id === preview.id) ?? null) : null;
  const highlightedVotes = votes[preview?.id ?? activeId] ?? 0;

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
    <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_23rem] xl:grid-cols-[minmax(0,1fr)_24.5rem]">
      {/* Kiri: Daftar usulan & kotak pemilih 1-10 */}
      <div className="flex flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border border-line bg-white text-ink shadow-soft">
        <div className="flex items-center justify-between gap-3 border-b sm:flex-wrap border-line bg-cloud/80 px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-ink sm:text-xl">Coba bagikan 100 poin suara keluarga</h3>
            <p className="mt-0.5 text-xs text-muted">
              <span className="sm:hidden">Tekan + atau − pada tiap usulan.</span>
              <span className="max-sm:hidden">Ketuk kotak angka 1–10 atau tombol + / − pada tiap usulan.</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPreview(null);
              setVotes(used > 0 ? { a: 0, b: 0, c: 0, d: 0 } : INITIAL_VOTES);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line-strong bg-white px-3 py-1.5 text-xs max-sm:min-h-11 font-semibold text-ink-soft transition hover:border-ink hover:text-ink"
          >
            <RotateCcw className="size-3.5" /> {used > 0 ? (
              <span>
                Ulangi<span className="max-sm:hidden"> dari nol</span>
              </span>
            ) : (
              "Contoh awal"
            )}
          </button>
        </div>

        <div className="flex-1 divide-y divide-line">
          {SAMPLE.map((item, idx) => {
            const v = votes[item.id] ?? 0;
            const pts = v * v;
            const nextCost = 2 * v + 1;
            const canAdd = v < MAX_VOTES && nextCost <= remaining;
            const maxAffordable = remaining + pts;

            return (
              <div key={item.id} className="px-4 py-3 sm:px-6 sm:py-4">
                {/* Baris atas: nomor kotak + judul + ringkasan poin + tombol kotak -/+ */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="num flex size-7 shrink-0 items-center justify-center rounded-md bg-sky-50 max-sm:hidden text-xs font-bold text-sky-700 ring-1 ring-inset ring-sky-200">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p className="text-base leading-snug font-bold text-ink sm:truncate">{item.title}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="num hidden text-right sm:block">
                      <span className="block text-sm leading-tight font-bold text-ink">{pts} poin</span>
                      <span className="block text-xs text-muted">{v} suara</span>
                    </div>

                    <div className="inline-flex items-center overflow-hidden rounded-lg border border-line-strong bg-white">
                      <button
                        type="button"
                        aria-label={`Kurangi suara ${item.title}`}
                        onClick={() => step(item.id, -1)}
                        disabled={v === 0}
                        className="flex size-9 items-center justify-center text-ink transition hover:bg-cloud disabled:opacity-30 max-sm:size-11 sm:size-10"
                      >
                        <Minus className="size-4" strokeWidth={2.5} />
                      </button>
                      <span className="num flex h-9 w-9 items-center justify-center border-x border-line bg-cloud/60 text-base font-bold text-ink max-sm:h-11 sm:h-10 sm:w-10">
                        {v}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tambah suara ${item.title}`}
                        onMouseEnter={() => setPreview({ id: item.id, target: v + 1 })}
                        onMouseLeave={() => setPreview(null)}
                        onFocus={() => setPreview({ id: item.id, target: v + 1 })}
                        onBlur={() => setPreview(null)}
                        onClick={() => step(item.id, 1)}
                        disabled={!canAdd}
                        className="flex size-9 items-center justify-center bg-ink text-white transition hover:bg-sky-700 disabled:bg-line-strong max-sm:size-11 sm:size-10"
                      >
                        <Plus className="size-4" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Baris bawah: 10 kotak suara seragam + keterangan biaya berikutnya */}
                <div className="mt-2.5 flex flex-col gap-1.5 sm:mt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                  {/* HP: kotak angka terlalu kecil untuk jari, jadi cukup bilah penanda; suara diatur lewat + dan − */}
                  <div aria-hidden className="grid grid-cols-10 gap-1 sm:hidden">
                    {Array.from({ length: MAX_VOTES }, (_, i) => (
                      <span key={i} className={cx("h-1.5 rounded-full transition-colors", i < v ? "bg-sky-700" : "bg-line")} />
                    ))}
                  </div>
                  <div className="hidden sm:flex sm:items-center sm:gap-1" role="group" aria-label={`Kotak suara ${item.title}`}>
                    {Array.from({ length: MAX_VOTES }, (_, i) => {
                      const target = i + 1;
                      const cost = target * target;
                      const filled = target <= v;
                      const isPreviewed =
                        preview?.id === item.id && target > v && target <= preview.target && previewExtra > 0;
                      const isNext = target === v + 1 && canAdd;
                      const affordable = cost <= maxAffordable;

                      return (
                        <button
                          key={target}
                          type="button"
                          disabled={!affordable && !filled}
                          aria-label={`${target} suara (${cost} poin) untuk ${item.title}`}
                          title={target === v ? `Kurangi ke ${target - 1} suara` : `${target} suara = ${cost} poin`}
                          onMouseEnter={() => (affordable && target > v ? setPreview({ id: item.id, target }) : null)}
                          onMouseLeave={() => setPreview(null)}
                          onClick={() => setDirect(item.id, target === v ? target - 1 : target)}
                          className={cx(
                            "num flex h-7 w-full items-center justify-center rounded-[5px] border text-xs font-bold transition sm:w-7",
                            filled
                              ? "border-sky-700 bg-sky-700 text-white"
                              : isPreviewed
                                ? "border-sky-700 bg-sky-100 text-sky-800"
                                : isNext
                                  ? "border-sky-700/60 bg-sky-50/70 text-sky-800 hover:border-sky-700 hover:bg-sky-100"
                                  : affordable
                                    ? "border-line-strong bg-white text-ink-soft hover:border-sky-700 hover:text-sky-700"
                                    : "cursor-not-allowed border-line bg-cloud text-muted/40",
                          )}
                        >
                          {target}
                        </button>
                      );
                    })}
                  </div>

                  <p className="num text-xs text-muted sm:text-right">
                    <span className="font-bold text-ink sm:hidden">{pts} poin · </span>
                    {canAdd
                      ? `+1 suara perlu ${nextCost} poin`
                      : v >= MAX_VOTES
                        ? "Maksimal 10 suara"
                        : "Sisa poin belum cukup"}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Kanan: Papan 100 kotak poin (10x10) & patokan kotak poin */}
      <div className="flex flex-col justify-between gap-5 rounded-[var(--radius-card)] bg-sky-700 p-4 text-white shadow-soft sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-white/75 uppercase">Poin keluarga terpakai</p>
            <p className="num mt-1 text-4xl leading-none font-bold tracking-tight">
              {used}
              <span className="text-xl font-semibold text-white/65">/{QUOTA}</span>
            </p>
          </div>
          <span
            className={cx(
              "num shrink-0 rounded-lg px-3 py-1.5 text-sm font-bold",
              remaining === 0 ? "bg-scarlet text-white" : "bg-white/15 text-white ring-1 ring-inset ring-white/25",
            )}
          >
            Sisa {remaining} poin
          </span>
        </div>

        {/* Grid 10x10 kotak seragam */}
        <div className="space-y-2.5">
          <div
            className="grid grid-cols-20 gap-[3px] sm:gap-1.5 lg:grid-cols-10"
            role="img"
            aria-label={`${used} dari ${QUOTA} kotak poin terpakai, tersisa ${remaining} poin`}
          >
            {Array.from({ length: QUOTA }, (_, idx) => {
              const isFilled = idx < used;
              const isPreview = !isFilled && idx < used + previewExtra;
              return (
                <span
                  key={idx}
                  className={cx(
                    "aspect-square rounded-[3px] transition-colors sm:rounded-[4px] duration-150",
                    isFilled
                      ? "bg-white shadow-[0_1px_2px_rgb(11_31_51/0.14)]"
                      : isPreview
                        ? "border-2 border-white bg-white/25"
                        : "border border-white/20 bg-sky-800/55",
                  )}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/90" aria-live="polite">
            {previewItem && previewExtra > 0 ? (
              <span className="num font-medium">
                +{previewExtra} kotak bergaris untuk “{previewItem.title}”
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-3.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block size-3 rounded-[3px] bg-white" /> Terpakai
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block size-3 rounded-[3px] border-2 border-white bg-white/25" /> Akan dipakai
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block size-3 rounded-[3px] border border-white/25 bg-sky-800/55" /> Tersisa
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Patokan poin dalam 5 kotak rapi */}
        <div className="border-t border-white/20 pt-4">
          <p className="mb-2.5 text-xs font-semibold text-white/80">Patokan poin per jumlah suara:</p>
          <div className="grid grid-cols-5 gap-1.5" aria-label="Patokan poin untuk 1 sampai 5 suara">
            {SCALE_STEPS.map((s) => {
              const p = s * s;
              const current = highlightedVotes === s;
              return (
                <div
                  key={s}
                  className={cx(
                    "num flex flex-col items-center justify-center rounded-lg px-1 py-2 text-center transition",
                    current
                      ? "bg-white font-bold text-sky-800 shadow-xs"
                      : "bg-sky-800/55 text-white ring-1 ring-inset ring-white/15",
                  )}
                >
                  <span className="text-sm leading-tight font-bold whitespace-nowrap">{p}<span className="max-sm:hidden"> poin</span></span>
                  <span className={cx("mt-0.5 text-[11px] leading-tight", current ? "text-sky-700" : "text-white/75")}>
                    {s} suara
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
