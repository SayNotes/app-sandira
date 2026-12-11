"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { CycleStatus } from "@sandira/shared";
import { FastForward } from "lucide-react";
import { HashBadge } from "@/components/layout/HashBadge";
import { useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { CycleStatusBadge } from "@/components/ui/diff-badge";

interface CycleHeaderProps {
  cycleId: string;
  regionName: string;
  district: string | null;
  regency: string | null;
  year: number;
  status: CycleStatus;
  v1Hash: string | null;
  v2Hash: string | null;
  isSandbox: boolean;
  canUploadV2: boolean;
}

export function CycleNavHeader({
  cycleId,
  regionName,
  district,
  regency,
  year,
  status,
  v1Hash,
  v2Hash,
  isSandbox,
  canUploadV2,
}: CycleHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { pushToast } = useToast();
  const [fastForwarding, setFastForwarding] = React.useState(false);

  const navItems = [
    { href: `/c/${cycleId}`, label: "Ringkasan", exact: true },
    { href: `/c/${cycleId}/usulan`, label: "Usulan V1" },
    { href: `/c/${cycleId}/voting`, label: "Ruang QV" },
    { href: `/c/${cycleId}/v1`, label: "Commit V1" },
    ...(canUploadV2 || isSandbox
      ? [{ href: `/c/${cycleId}/v2/unggah`, label: "Unggah V2" }]
      : []),
    { href: `/c/${cycleId}/diff`, label: "Policy Diff" },
    { href: `/c/${cycleId}/audit`, label: "Jejak Audit" },
    { href: `/c/${cycleId}/laporan`, label: "Laporan PDF" },
  ];

  const handleFastForwardToDiff = async () => {
    setFastForwarding(true);
    try {
      const res = await fetch(`/api/cycles/${cycleId}/upload-v2`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sample: true }),
      });
      const json = (await res.json()) as {
        data?: { diffSummary: { alignmentScore: number } };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        pushToast({
          tone: "error",
          title: "Gagal memuat draf sampel",
          description: json.error?.message ?? "Silakan coba lagi.",
        });
        return;
      }

      pushToast({
        tone: "success",
        title: "Commit V1 dikunci & Draf Sampel V2 disandingkan",
        description: `Skor Kepatuhan Aspirasi terhitung ${json.data.diffSummary.alignmentScore.toLocaleString("id-ID")}%.`,
      });
      router.push(`/c/${cycleId}/diff`);
      router.refresh();
    } finally {
      setFastForwarding(false);
    }
  };

  return (
    <div className="border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-[1360px] px-4 pt-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold text-[var(--text)] sm:text-2xl">
                {regionName} · TA {year}
              </h1>
              <CycleStatusBadge status={status} />
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {[district, regency].filter(Boolean).join(", ") || "Perencanaan Anggaran Tahunan"}
              {isSandbox ? " · Data fiktif untuk demonstrasi" : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <HashBadge hash={v1Hash} label="V1" />
            <HashBadge hash={v2Hash} label="V2" />
            {isSandbox && (status === "VOTING" || status === "LOCKED") ? (
              <Button
                variant="emerald"
                size="sm"
                disabled={fastForwarding}
                onClick={handleFastForwardToDiff}
              >
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {fastForwarding ? "Menyandingkan V1 vs V2…" : "Lewati ke Diff"}
                </span>
              </Button>
            ) : null}
          </div>
        </div>

        <nav
          aria-label="Navigasi tahapan siklus anggaran"
          className="mt-4 -mb-px flex gap-1 overflow-x-auto"
        >
          {navItems.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                  active
                    ? "border-[var(--brand)] text-[var(--brand)]"
                    : "border-transparent text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
