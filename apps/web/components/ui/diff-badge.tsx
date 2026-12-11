import * as React from "react";
import {
  CYCLE_STATUS_LABELS,
  DIFF_STATUS_LABELS,
  type CycleStatus,
  type DiffStatus,
  type MatchMethod,
  type ReviewState,
} from "@sandira/shared";
import {
  AlertTriangle,
  Check,
  CircleSlash,
  GitCompare,
  HelpCircle,
  Minus,
  Plus,
} from "lucide-react";

const DIFF_META: Record<
  DiffStatus,
  {
    symbol: string;
    classes: string;
  }
> = {
  MATCHED: {
    symbol: "+",
    classes:
      "border-[var(--matched-border)] bg-[var(--matched-bg)] text-[var(--matched)]",
  },
  MODIFIED: {
    symbol: "~",
    classes:
      "border-[var(--modified-border)] bg-[var(--modified-bg)] text-[var(--modified)]",
  },
  DROPPED: {
    symbol: "−",
    classes:
      "border-[var(--dropped-border)] bg-[var(--dropped-bg)] text-[var(--dropped)]",
  },
  INJECTED: {
    symbol: "!",
    classes:
      "border-[var(--injected-border)] bg-[var(--injected-bg)] text-[var(--injected)]",
  },
  OUT_OF_SCOPE: {
    symbol: "○",
    classes: "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]",
  },
};

/**
 * Badge status diff yang selalu memuat simbol/ikon + warna + label teks (NFR-06 & 12.4).
 */
export function DiffStatusBadge({
  status,
  compact = false,
}: {
  status: DiffStatus;
  compact?: boolean;
}) {
  const meta = DIFF_META[status];
  const Icon =
    status === "MATCHED"
      ? Plus
      : status === "MODIFIED"
        ? GitCompare
        : status === "DROPPED"
          ? Minus
          : status === "INJECTED"
            ? AlertTriangle
            : CircleSlash;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? meta.symbol : DIFF_STATUS_LABELS[status]}</span>
    </span>
  );
}

/**
 * Gutter simbol tengah (+, ~, −, !) pada Split-Screen Diff Viewer.
 */
export function DiffGutterSymbol({ status }: { status: DiffStatus }) {
  const meta = DIFF_META[status];
  return (
    <span
      title={DIFF_STATUS_LABELS[status]}
      aria-label={DIFF_STATUS_LABELS[status]}
      className={`font-mono-num inline-flex h-7 w-7 items-center justify-center rounded-full border text-sm font-bold ${meta.classes}`}
    >
      {meta.symbol}
    </span>
  );
}

/**
 * Confidence Badge sesuai Bagian 12.2:
 * - >= 80% / CODE / MANUAL -> "Cocok Otomatis 92%" (netral)
 * - 55-79% & PENDING -> "Perlu Konfirmasi 72%" (garis putus-putus amber)
 */
export function ConfidenceBadge({
  confidence,
  matchMethod,
  reviewState,
}: {
  confidence: number | null;
  matchMethod: MatchMethod;
  reviewState: ReviewState;
}) {
  if (confidence === null || matchMethod === "NONE") {
    return null;
  }

  const pct = Math.round(confidence * 100);

  if (reviewState === "PENDING") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--modified)] bg-[var(--modified-bg)] px-2.5 py-0.5 text-xs font-medium text-[var(--modified)]">
        <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Perlu Konfirmasi {pct}%</span>
      </span>
    );
  }

  if (matchMethod === "MANUAL") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
        <Check className="h-3 w-3 shrink-0 text-[var(--matched)]" aria-hidden="true" />
        <span>Pasangan Manual Auditor</span>
      </span>
    );
  }

  if (matchMethod === "CODE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
        <Check className="h-3 w-3 shrink-0 text-[var(--matched)]" aria-hidden="true" />
        <span>Kode Usulan 100%</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
      {reviewState === "CONFIRMED" ? (
        <Check className="h-3 w-3 shrink-0 text-[var(--matched)]" aria-hidden="true" />
      ) : null}
      <span>
        {reviewState === "CONFIRMED" ? `Dikonfirmasi Auditor ${pct}%` : `Cocok Otomatis ${pct}%`}
      </span>
    </span>
  );
}

export function CycleStatusBadge({ status }: { status: CycleStatus }) {
  const styles: Record<CycleStatus, string> = {
    DRAFT: "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)]",
    VOTING: "border-blue-200 bg-[var(--brand-soft)] text-[var(--brand)]",
    LOCKED: "border-[var(--matched-border)] bg-[var(--matched-bg)] text-[var(--matched)]",
    DIFFED: "border-[var(--modified-border)] bg-[var(--modified-bg)] text-[var(--modified)]",
    PUBLISHED: "border-slate-300 bg-slate-900 text-white",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {CYCLE_STATUS_LABELS[status]}
    </span>
  );
}
