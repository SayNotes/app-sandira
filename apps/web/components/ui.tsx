import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import {
  CheckCircle2,
  CircleDashed,
  MinusCircle,
  PlusCircle,
  TrendingDown,
  TrendingUp,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { CycleStatus, DiffStatus } from "@sandira/shared/enums";
import { CYCLE_STATUS_LABELS, DIFF_STATUS_LABELS } from "@sandira/shared/enums";

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/* --------------------------------------------------------------- tombol */

type Variant = "primary" | "sky" | "dark" | "outline" | "ghost" | "light";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-scarlet text-white hover:bg-scarlet-600 shadow-[0_8px_24px_-10px_rgb(235_47_51/0.7)]",
  sky: "bg-sky text-white hover:bg-sky-600 shadow-[0_8px_24px_-12px_rgb(44_153_214/0.8)]",
  dark: "bg-ink text-white hover:bg-ink-soft",
  outline: "border border-line-strong bg-white text-ink hover:border-ink/40",
  ghost: "text-ink hover:bg-ink/5",
  light: "bg-white/15 text-white ring-1 ring-white/40 backdrop-blur hover:bg-white/25",
};
const SIZES: Record<Size, string> = {
  sm: "min-h-10 px-4 py-1.5 text-sm gap-1.5",
  md: "min-h-12 px-5 py-2 text-base gap-2",
  lg: "min-h-14 px-7 py-2.5 text-base gap-2.5",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center rounded-full text-center leading-tight font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]",
    VARIANTS[variant],
    SIZES[size],
    extra,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/* ----------------------------------------------------------- label/pill */

export function Eyebrow({ children, tone = "light", className }: { children: ReactNode; tone?: "light" | "dark"; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex w-fit items-center gap-2 self-start rounded-full px-3 py-1 text-xs font-semibold tracking-[0.14em] uppercase",
        tone === "light" ? "border border-line bg-white text-muted" : "border border-white/30 bg-white/10 text-white/85",
        className,
      )}
    >
      <span className={cx("size-1.5 rounded-full", tone === "light" ? "bg-sky" : "bg-white")} />
      {children}
    </span>
  );
}

export function Card({ className = "", ...props }: ComponentProps<"div">) {
  // Tanpa tailwind-merge: latar & garis bawaan hanya dipasang bila className tidak menimpanya.
  const customBg = /(^|\s)bg-/.test(className);
  const noBorder = /(^|\s)border-0(\s|$)/.test(className);
  return (
    <div
      className={cx("rounded-[var(--radius-card)] shadow-soft", !noBorder && "border border-line", !customBg && "bg-white", className)}
      {...props}
    />
  );
}

/**
 * Sambungan melengkung antarbagian berbeda warna: bagian atas seolah mengalir ke bagian di bawahnya.
 * `top` dipasang di bagian bawah dan diwarnai warna bagian atas; `bottom` dipasang di bagian atas
 * (untuk latar foto) dan diwarnai warna bagian berikutnya. Warna diatur lewat kelas `text-*`.
 * Induk wajib `relative` dan tidak `overflow-hidden`: bentuknya sengaja lebih beberapa piksel
 * ke bagian sebelah agar tidak muncul garis rambut di sambungan.
 */
/** Satu gelombang landai sebagai pengganti lengkungan bila `shape="wave"`: tepi bawah dan pasangannya untuk tepi atas. */
const WAVE_BOTTOM = "M0 37C240 -3 480 -3 720 37S1200 77 1440 37V79H0Z";
const WAVE_TOP = "M0 -4V37C240 77 480 77 720 37S1200 -3 1440 37V-4Z";

export function SectionCurve({ edge, shape = "arc", className }: { edge: "top" | "bottom"; shape?: "arc" | "wave"; className: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1440 75"
      preserveAspectRatio="none"
      className={cx("pointer-events-none absolute inset-x-0 h-[clamp(28px,6vw,96px)] w-full overflow-visible", edge === "top" ? "top-0" : "bottom-0", className)}
    >
      <path fill="currentColor" d={
          shape === "wave"
            ? edge === "top"
              ? WAVE_TOP
              : WAVE_BOTTOM
            : edge === "top"
              ? "M0 -4V0C360 100 1080 100 1440 0V-4Z"
              : "M0 0C360 100 1080 100 1440 0V79H0Z"
        } />
    </svg>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  align = "left",
  tone = "light",
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  align?: "left" | "center";
  /** `dark` untuk bagian berlatar gelap: label ikut gelap, warna judul mengikuti teks bagian (putih). */
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col gap-4", align === "center" && "mx-auto items-center text-center", className)}>
      {eyebrow ? (
        <div>
          <Eyebrow tone={tone}>{eyebrow}</Eyebrow>
        </div>
      ) : null}
      <h2 className="text-[clamp(2rem,4.2vw,3.75rem)] leading-[1.02] font-bold tracking-[-0.035em] text-balance">{title}</h2>
    </div>
  );
}

/* ---------------------------------------------------------- status diff */

export const DIFF_STYLE: Record<DiffStatus, { icon: LucideIcon; chip: string; bar: string; text: string }> = {
  MATCHED: { icon: CheckCircle2, chip: "bg-ok-50 text-ok ring-ok/20", bar: "bg-ok", text: "text-ok" },
  MODIFIED: { icon: TrendingDown, chip: "bg-warn-50 text-warn ring-warn/25", bar: "bg-warn", text: "text-warn" },
  DROPPED: { icon: XCircle, chip: "bg-scarlet-50 text-scarlet-700 ring-scarlet/25", bar: "bg-scarlet", text: "text-scarlet-700" },
  INJECTED: { icon: PlusCircle, chip: "bg-inject-50 text-inject ring-inject/25", bar: "bg-inject", text: "text-inject" },
  OUT_OF_SCOPE: { icon: MinusCircle, chip: "bg-scope-50 text-scope ring-scope/25", bar: "bg-scope", text: "text-scope" },
};

export function StatusChip({ status, deltaPct, className }: { status: DiffStatus; deltaPct?: number | null; className?: string }) {
  const s = DIFF_STYLE[status];
  const Icon = status === "MODIFIED" && (deltaPct ?? 0) > 0 ? TrendingUp : s.icon;
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset", s.chip, className)}>
      <Icon className="size-3.5" aria-hidden />
      {DIFF_STATUS_LABELS[status]}
    </span>
  );
}

const CYCLE_STYLE: Record<CycleStatus, string> = {
  DRAFT: "bg-scope-50 text-ink-soft ring-line-strong",
  VOTING: "bg-sky-50 text-sky-700 ring-sky/30",
  LOCKED: "bg-ink text-white ring-ink",
  DIFFED: "bg-warn-50 text-warn ring-warn/25",
  PUBLISHED: "bg-ok-50 text-ok ring-ok/25",
};

export function CycleBadge({ status, className }: { status: CycleStatus; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset", CYCLE_STYLE[status], className)}>
      {status === "VOTING" ? (
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-sky opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-sky" />
        </span>
      ) : (
        <CircleDashed className="size-3.5" aria-hidden />
      )}
      {CYCLE_STATUS_LABELS[status]}
    </span>
  );
}

/* ------------------------------------------------------------- form */

const inputBase =
  "w-full rounded-xl border border-line-strong bg-white text-ink placeholder:text-muted/70 outline-none transition focus:border-sky focus:ring-4 focus:ring-sky/15 disabled:bg-cloud";
export const inputClass = `${inputBase} min-h-12 px-3.5 py-2.5 text-base`;
/** Masukan besar (token, nomor laporan). */
export const inputLargeClass = `${inputBase} h-14 px-4 text-lg`;

export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={cx("flex flex-col gap-1.5", className)}>
      <span className="text-base font-semibold text-ink">{label}</span>
      {children}
      {error ? <span className="text-sm font-medium text-scarlet-700">{error}</span> : hint ? <span className="text-sm text-muted">{hint}</span> : null}
    </label>
  );
}

export function Stat({ label, value, sub, className, valueClass }: { label: string; value: ReactNode; sub?: ReactNode; className?: string; valueClass?: string }) {
  return (
    <div className={cx("flex flex-col gap-1", className)}>
      <span className="text-xs font-medium tracking-wide text-muted uppercase">{label}</span>
      <span className={cx("num text-2xl font-bold tracking-tight", valueClass)}>{value}</span>
      {sub ? <span className="text-xs text-muted">{sub}</span> : null}
    </div>
  );
}
