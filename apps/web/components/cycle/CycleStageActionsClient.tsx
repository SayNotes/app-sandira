"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { CycleStatus } from "@sandira/shared";
import { Lock, Play, Send } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog-drawer";

export function CycleStageActionsClient({
  cycleId,
  status,
  canAdmin,
}: {
  cycleId: string;
  status: CycleStatus;
  canAdmin: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [loading, setLoading] = React.useState(false);
  const [lockDialogOpen, setLockDialogOpen] = React.useState(false);
  const [publishDialogOpen, setPublishDialogOpen] = React.useState(false);

  if (!canAdmin) return null;

  const handleOpenVoting = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/cycles/${cycleId}/open-voting`, {
        method: "POST",
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Belum dapat membuka pemungutan suara",
          description: json.error?.message,
        });
        return;
      }
      pushToast({
        tone: "success",
        title: "Pemungutan suara Quadratic Voting dibuka",
        description: "Daftar usulan V1 kini terkunci dari pengubahan rincian.",
      });
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const handleLockV1 = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/cycles/${cycleId}/lock-v1`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        data?: { v1Hash: string };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        pushToast({
          tone: "error",
          title: "Gagal mengunci Commit V1",
          description: json.error?.message,
        });
        return;
      }
      setLockDialogOpen(false);
      pushToast({
        tone: "success",
        title: "Commit V1 berhasil dikunci permanen",
        description: `Hash SHA-256 diterbitkan: ${json.data.v1Hash.slice(0, 12)}…`,
      });
      router.push(`/c/${cycleId}/v1`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const handlePublishFinal = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/cycles/${cycleId}/publish`, {
        method: "POST",
      });
      const json = (await res.json()) as { error?: { message: string } };
      if (!res.ok) {
        pushToast({
          tone: "error",
          title: "Belum dapat mempublikasikan siklus final",
          description: json.error?.message,
        });
        return;
      }
      setPublishDialogOpen(false);
      pushToast({
        tone: "success",
        title: "Siklus Anggaran Diterbitkan Final",
        description: "Siklus kini bersifat baca-saja permanen.",
      });
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        {status === "DRAFT" ? (
          <Button onClick={handleOpenVoting} disabled={loading}>
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>Buka Pemungutan Suara QV</span>
          </Button>
        ) : null}

        {status === "VOTING" ? (
          <Button onClick={() => setLockDialogOpen(true)} disabled={loading}>
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>Kunci Commit V1</span>
          </Button>
        ) : null}

        {status === "DIFFED" ? (
          <Button onClick={() => setPublishDialogOpen(true)} disabled={loading}>
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Terbitkan Laporan Final</span>
          </Button>
        ) : null}
      </div>

      <ConfirmDialog
        open={lockDialogOpen}
        onOpenChange={setLockDialogOpen}
        title="Kunci Permanen Hasil Voting menjadi Commit V1?"
        description="Tindakan ini tidak dapat dibatalkan. Pemungutan suara warga akan ditutup, peringkat usulan dibekukan, dan sistem menerbitkan sidik jari SHA-256 (v1_hash) yang tidak bisa diubah kembali."
        confirmLabel="Kunci Commit V1 Sekarang"
        loading={loading}
        onConfirm={handleLockV1}
      />

      <ConfirmDialog
        open={publishDialogOpen}
        onOpenChange={setPublishDialogOpen}
        title="Terbitkan Final Siklus Anggaran?"
        description="Setelah dipublikasikan (PUBLISHED), seluruh alasan perubahan dan status perbandingan bersifat baca-saja permanen."
        confirmLabel="Terbitkan Final"
        loading={loading}
        onConfirm={handlePublishFinal}
      />
    </>
  );
}
