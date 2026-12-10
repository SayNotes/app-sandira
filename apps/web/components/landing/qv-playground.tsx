"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { cx } from "@/components/ui";

const SAMPLE = [
  { id: "a", title: "Perbaikan Drainase RW 03", color: "bg-sky", ring: "ring-sky", text: "text-sky-700" },
  { id: "b", title: "Renovasi Posyandu Melati", color: "bg-scarlet", ring: "ring-scarlet", text: "text-scarlet-700" },
  { id: "c", title: "Pavingisasi Jalan Tani", color: "bg-ink", ring: "ring-ink", text: "text-ink" },
  { id: "d", title: "PJU Tenaga Surya RW 05", color: "bg-sky-300", ring: "ring-sky-300", text: "text-sky-800" },
];

const QUOTA = 100;

export function QvPlayground() {
  const [votes, setVotes] = useState<Record<string, number>>({ a: 6, b: 5, c: 3, d: 1 });
  const used = useMemo(() => Object.values(votes).reduce((s, v) => s + v * v, 0), [votes]);
  const remaining = QUOTA - used;

  const cells = useMemo(() => {
    const out: Array<{ color: string; first: boolean } | null> = [];
    for (const item of SAMPLE) {
      const v = votes[item.id] ?? 0;
      for (let i = 0; i < v * v; i++) out.push({ color: item.color, first: i === 0 });
    }
    while (out.length < QUOTA) out.push(null);
    return out;
  }, [votes]);

  const change = (id: string, delta: number) =>
    setVotes((prev) => {
      const next = Math.max(0, Math.min(10, (prev[id] ?? 0) + delta));
      const projected = used - (prev[id] ?? 0) ** 2 + next * next;
      if (projected > QUOTA) return prev;
      return { ...prev, [id]: next };
    });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.05fr_1fr]">
      <div className="flex flex-col gap-3">
        {SAMPLE.map((item) => {
          const v = votes[item.id] ?? 0;
          const nextCost = 2 * v + 1;
          const blocked = nextCost > remaining || v >= 10;
          return (
            <div key={item.id} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-soft">
              <span className={cx("size-3 shrink-0 rounded-full", item.color)} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{item.title}</p>
                <p className="num text-xs text-muted">
                  {v} suara = <b className="text-ink">{v * v} kredit</b> · suara berikutnya +{nextCost}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Kurangi suara ${item.title}`}
                  onClick={() => change(item.id, -1)}
                  disabled={v === 0}
                  className="flex size-9 items-center justify-center rounded-full border border-line-strong transition hover:border-ink disabled:opacity-30"
                >
                  <Minus className="size-4" />
                </button>
                <span className="num w-7 text-center text-lg font-bold">{v}</span>
                <button
                  type="button"
                  aria-label={`Tambah suara ${item.title}`}
                  onClick={() => change(item.id, 1)}
                  disabled={blocked}
                  className="flex size-9 items-center justify-center rounded-full bg-ink text-white transition hover:bg-sky disabled:bg-line-strong"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => setVotes({ a: 0, b: 0, c: 0, d: 0 })}
          className="mt-1 inline-flex items-center gap-2 self-start text-sm font-semibold text-muted hover:text-ink"
        >
          <RotateCcw className="size-4" /> Kosongkan alokasi
        </button>
      </div>

      <div className="rounded-[28px] bg-ink p-6 text-white md:p-8">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-white/60 uppercase">Kredit terpakai</p>
            <p className="num text-5xl font-bold tracking-tight">
              {used}
              <span className="text-2xl text-white/50">/{QUOTA}</span>
            </p>
          </div>
          <p className={cx("num rounded-full px-3 py-1 text-sm font-semibold", remaining === 0 ? "bg-scarlet" : "bg-white/10")}>
            Sisa {remaining}
          </p>
        </div>
        <div className="mt-6 grid grid-cols-10 gap-1.5" role="img" aria-label={`${used} dari ${QUOTA} kredit terpakai`}>
          {cells.map((c, i) => (
            <span
              key={i}
              className={cx(
                "aspect-square rounded-[5px] transition-colors duration-300",
                c ? c.color : "bg-white/10",
                c?.first && "ring-2 ring-white/70 ring-offset-1 ring-offset-ink",
              )}
            />
          ))}
        </div>
        <div className="mt-6 grid grid-cols-5 gap-2 text-center">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="rounded-xl bg-white/5 py-2">
              <p className="num text-lg font-bold">{n * n}</p>
              <p className="text-[11px] text-white/60">{n} suara</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-sm leading-relaxed text-white/70">
          Biaya naik kuadratik. Prioritas yang benar-benar penting tetap bisa didukung kuat, tetapi satu kelompok tidak bisa memborong hasil.
        </p>
      </div>
    </div>
  );
}
