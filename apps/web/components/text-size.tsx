"use client";

import { useEffect, useSyncExternalStore } from "react";
import { cx } from "./ui";

const SIZES = [
  { key: "normal", label: "Biasa" },
  { key: "besar", label: "Besar" },
  { key: "sangat-besar", label: "Sangat besar" },
] as const;
type TextSize = (typeof SIZES)[number]["key"];

const STORAGE_KEY = "sandira-ukuran-huruf";
const CHANGE_EVENT = "sandira:ukuran-huruf";

function readSize(): TextSize {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return SIZES.find((s) => s.key === raw)?.key ?? "normal";
  } catch {
    return (document.documentElement.dataset.text as TextSize | undefined) ?? "normal";
  }
}

function applySize(size: TextSize) {
  if (size === "normal") delete document.documentElement.dataset.text;
  else document.documentElement.dataset.text = size;
}

function saveSize(size: TextSize) {
  applySize(size);
  try {
    window.localStorage.setItem(STORAGE_KEY, size);
  } catch {
    // Penyimpanan browser diblokir: ukuran tetap berlaku selama halaman terbuka.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function useTextSize(): TextSize {
  return useSyncExternalStore(subscribe, readSize, () => "normal");
}

/** Memasang ukuran huruf tersimpan di setiap halaman; dipasang sekali di Providers. */
export function TextSizeSync() {
  const size = useTextSize();
  useEffect(() => applySize(size), [size]);
  return null;
}

/** Tombol ringkas di header: setiap ketukan memperbesar huruf satu tingkat, lalu kembali ke biasa. */
export function TextSizeButton({ tone = "dark", className }: { tone?: "light" | "dark"; className?: string }) {
  const size = useTextSize();
  const index = SIZES.findIndex((s) => s.key === size);
  const next = SIZES[(index + 1) % SIZES.length]!;
  return (
    <button
      type="button"
      onClick={() => saveSize(next.key)}
      aria-label={`Ukuran huruf ${SIZES[index]!.label.toLowerCase()}. Ketuk untuk mengubah ke ${next.label.toLowerCase()}`}
      title="Ubah ukuran huruf"
      className={cx(
        "flex size-11 shrink-0 items-center justify-center rounded-full font-bold transition",
        tone === "light" ? "text-white hover:bg-white/10" : "text-ink hover:bg-ink/5",
        className,
      )}
    >
      <span aria-hidden className="text-lg leading-none">
        A<span className="text-sm">{index === SIZES.length - 1 ? "−" : "+"}</span>
      </span>
    </button>
  );
}

/** Pilihan lengkap dengan label, untuk menu layar penuh. */
export function TextSizePicker() {
  const size = useTextSize();
  return (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Ukuran huruf">
      <span className="text-base font-semibold">Ukuran huruf:</span>
      {SIZES.map((s) => (
        <button
          key={s.key}
          type="button"
          aria-pressed={size === s.key}
          onClick={() => saveSize(s.key)}
          className={cx("min-h-11 rounded-full px-4 text-base font-semibold ring-1 transition", size === s.key ? "bg-white text-sky-800 ring-white" : "text-white ring-white/50 hover:bg-white/10")}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
