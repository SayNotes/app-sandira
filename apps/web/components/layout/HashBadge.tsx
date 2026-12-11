"use client";

import * as React from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { Check, Copy, Lock } from "lucide-react";
import { shortenHash } from "@/lib/format";

export function HashBadge({
  hash,
  label,
  head = 6,
  tail = 4,
}: {
  hash: string | null | undefined;
  label?: string;
  head?: number;
  tail?: number;
}) {
  const [copied, setCopied] = React.useState(false);

  if (!hash) {
    return (
      <span className="font-mono-num inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs text-[var(--text-muted)]">
        {label ? <span className="font-sans font-medium">{label}:</span> : null}
        <span>Belum terkunci</span>
      </span>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback diam bila clipboard tidak tersedia
    }
  };

  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Salin hash ${label ?? "SHA-256"}: ${hash}`}
          className="font-mono-num inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
        >
          <Lock className="h-3 w-3 shrink-0 text-[var(--matched)]" aria-hidden="true" />
          {label ? (
            <span className="font-sans font-semibold text-[var(--text-muted)]">
              {label}
            </span>
          ) : null}
          <span>{shortenHash(hash, head, tail)}</span>
          {copied ? (
            <Check className="h-3 w-3 shrink-0 text-[var(--matched)]" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          )}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="bottom"
          sideOffset={6}
          className="overlay-shadow z-50 max-w-sm rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)]"
        >
          <p className="font-semibold text-[var(--text-muted)]">
            {copied ? "Hash SHA-256 disalin ke papan klip" : "Klik untuk menyalin SHA-256 penuh"}
          </p>
          <p className="font-mono-num mt-1 break-all text-[11px] leading-relaxed text-[var(--text)]">
            {hash}
          </p>
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
