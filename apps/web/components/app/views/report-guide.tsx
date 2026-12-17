"use client";

import { useState } from "react";
import { GuideCue, useGuide } from "../guide";
import type { GuideStep } from "../spotlight-guide";
import { AUDITOR_STEPS } from "./diff-guide";

/** Babak pengawas BPD, bagian kedua: memeriksa syarat lalu menerbitkan Berita Acara. */
export function ReportGuide({ pending, missing, published, publishing }: { pending: number; missing: number; published: boolean; publishing: boolean }) {
  const { close } = useGuide();
  const [checked, setChecked] = useState(false);
  const key = published ? "selesai" : checked ? "terbitkan" : "syarat";

  const steps: Record<typeof key, Omit<GuideStep, "key">> = {
    syarat: {
      number: 4,
      target: ["syarat"],
      title: pending > 0 ? "Belum bisa diterbitkan" : "Cek dulu syaratnya",
      body:
        pending > 0
          ? "Masih ada kegiatan yang menunggu diperiksa. Selesaikan dulu di halaman Bandingkan."
          : missing > 0
            ? `Masih ada ${missing} perubahan tanpa penjelasan. Laporan tetap boleh terbit, dan kekurangan itu ikut tercetak supaya warga tahu.`
            : "Semua kegiatan sudah diperiksa dan dijelaskan.",
      primary: pending > 0 ? { label: "Tutup", onClick: close } : { label: "Lanjut", onClick: () => setChecked(true) },
    },
    terbitkan: {
      number: 5,
      target: ["terbitkan"],
      pointAt: ["terbitkan"],
      interactive: true,
      title: "Terbitkan Berita Acara",
      body: "Tekan tombol merah. Laporan mendapat kode QR untuk mengecek keasliannya.",
    },
    selesai: {
      target: ["berita-acara"],
      title: "Latihan selesai!",
      body: "Anda sudah melihat seluruh perjalanannya, dari suara warga sampai laporan resmi. Laporan ini bisa diunduh, dan keasliannya bisa dicek siapa saja.",
      primary: { label: "Selesai", onClick: close },
    },
  };

  return (
    <GuideCue
      step={{ key: `laporan-${key}`, total: AUDITOR_STEPS, ...steps[key] }}
      waiting={publishing ? "Menerbitkan Berita Acara…" : null}
      onBack={key === "terbitkan" ? () => setChecked(false) : undefined}
    />
  );
}
