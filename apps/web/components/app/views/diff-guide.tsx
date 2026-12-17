"use client";

import { useState } from "react";
import type { DiffRowViewDto, DiffSummaryDto } from "@sandira/shared";
import { requiresOfficialReason } from "@sandira/engine/diff";
import { formatPct } from "@/lib/format";
import { GuideCue, switchPracticeRole, useGuide } from "../guide";
import type { GuideStep } from "../spotlight-guide";

/** Jumlah langkah perangkat desa: tiga di halaman Unggah Anggaran, tiga di halaman Bandingkan. */
export const OFFICER_STEPS = 6;
/** Jumlah langkah pengawas BPD: tiga di halaman Bandingkan, dua di halaman Laporan Resmi. */
export const AUDITOR_STEPS = 5;

type Steps<K extends string> = Record<K, Omit<GuideStep, "key">>;

interface DiffGuideProps {
  cycleId: string;
  summary: DiffSummaryDto;
  rows: DiffRowViewDto[];
  openRow: DiffRowViewDto | null;
  onCloseRow: () => void;
}

/** Babak perangkat desa, bagian kedua: menjelaskan satu kegiatan yang berubah kepada warga. */
export function ReasonGuide({ cycleId, summary, rows, openRow, onCloseRow }: DiffGuideProps) {
  const { advance, close } = useGuide();
  // Baris latihan dipilih sekali di awal; usulan yang dicoret didahulukan karena paling perlu penjelasan.
  const [row] = useState(() => {
    const missing = rows.filter((r) => requiresOfficialReason(r.status) && r.reason === null);
    return missing.find((r) => r.status === "DROPPED") ?? missing[0] ?? null;
  });
  // Halaman dimuat ulang saat rincian baris latihan terbuka: langsung lanjutkan dari sana.
  const [seenScore, setSeenScore] = useState(row !== null && openRow?.id === row.id);
  const opened = row !== null && openRow?.id === row.id;
  const key = !seenScore ? "skor" : opened ? (openRow.reason ? "selesai" : "tulis") : row ? "buka" : "selesai";
  const title = row?.v1?.title ?? row?.v2?.title ?? "";

  const steps: Steps<typeof key> = {
    skor: {
      number: 4,
      target: ["skor"],
      title: `${formatPct(summary.alignmentScore)} sesuai pilihan warga`,
      body: <>Angka ini menunjukkan seberapa banyak usulan utama warga yang benar-benar masuk anggaran. Yang berubah perlu Anda jelaskan.</>,
      primary: { label: "Lanjut", onClick: () => setSeenScore(true) },
    },
    buka: {
      number: 5,
      target: [`baris-${row?.id}`],
      pointAt: [`baris-${row?.id}`],
      interactive: true,
      title: row?.status === "DROPPED" ? "Usulan ini dicoret" : "Kegiatan ini berubah",
      body: <>“{title}” belum punya penjelasan. Tekan barisnya untuk membuka rinciannya.</>,
    },
    tulis: {
      number: 6,
      target: ["alasan"],
      pointAt: ["alasan-simpan"],
      interactive: true,
      title: "Jelaskan kepada warga",
      body: "Contoh kalimat sudah diisikan dan boleh Anda ubah. Setelah itu tekan “Simpan penjelasan”.",
    },
    selesai: {
      target: ["alasan-tersimpan"],
      title: row ? "Penjelasan sudah tersimpan" : "Semua perubahan sudah dijelaskan",
      body: "Warga bisa membacanya kapan saja, dan setiap perubahan tercatat di riwayat. Berikutnya, pengawas BPD memeriksa kegiatan yang namanya mirip.",
      primary: {
        label: "Lanjut jadi pengawas BPD",
        onClick: () => advance("Menyiapkan tugas pengawas BPD…", `/c/${cycleId}/diff`, () => switchPracticeRole(cycleId, "AUDITOR")),
      },
      secondary: { label: "Selesai", onClick: close },
    },
  };

  return (
    <GuideCue
      step={{ key: `alasan-${key}`, total: OFFICER_STEPS, ...steps[key] }}
      onBack={key === "tulis" ? onCloseRow : key === "buka" ? () => setSeenScore(false) : undefined}
    />
  );
}

/** Babak pengawas BPD, bagian pertama: memutuskan apakah dua kegiatan bernama mirip itu sama. */
export function AuditorGuide({ cycleId, summary, rows, openRow, onCloseRow }: DiffGuideProps) {
  const { advance } = useGuide();
  const [row] = useState(() => rows.find((r) => r.reviewState === "PENDING") ?? null);
  const [pendingAtStart] = useState(summary.pendingReview);
  const [started, setStarted] = useState(row !== null && openRow?.id === row.id);
  const [compared, setCompared] = useState(false);
  const decided = row === null || summary.pendingReview < pendingAtStart;
  const opened = row !== null && openRow?.id === row.id;
  const key = !started ? "mulai" : decided ? "tercatat" : !opened ? "buka" : !compared ? "sanding" : "putuskan";
  const separated = row !== null && !rows.some((r) => r.id === row.id && r.reviewState === "CONFIRMED");

  const steps: Steps<typeof key> = {
    mulai: {
      title: "Sekarang Anda pengawas desa (BPD)",
      body: "Kadang nama kegiatan di anggaran sedikit berbeda dari usulan warga. Tugas Anda memastikan apakah keduanya kegiatan yang sama.",
      primary: { label: "Mulai", onClick: () => setStarted(true) },
    },
    buka: {
      number: 1,
      target: [`baris-${row?.id}`],
      pointAt: [`baris-${row?.id}`],
      interactive: true,
      title: "Kegiatan ini perlu dicek",
      body: "Namanya mirip, tetapi belum tentu sama. Tekan barisnya untuk membandingkan.",
    },
    sanding: {
      number: 2,
      target: ["sanding"],
      interactive: true, // supaya isinya bisa digeser di HP
      title: "Bandingkan keduanya",
      body: "Satu dari usulan warga, satu dari anggaran desa. Perhatikan nama, lokasi, dan biayanya.",
      primary: { label: "Sudah saya baca", onClick: () => setCompared(true) },
    },
    putuskan: {
      number: 3,
      target: ["putusan"],
      keepVisible: ["putusan-tombol"],
      interactive: true,
      title: "Menurut Anda sama?",
      body: "Pilih salah satu tombol. Tidak ada jawaban salah di latihan ini.",
    },
    tercatat: {
      title: row ? "Keputusan Anda tercatat" : "Semua sudah diperiksa",
      body: (
        <>
          {row ? (separated ? "Keduanya sekarang dihitung sebagai kegiatan yang berbeda. " : "Keduanya sekarang dihitung sebagai kegiatan yang sama. ") : null}
          Sekarang laporan resminya bisa diterbitkan.
        </>
      ),
      primary: { label: "Lanjut ke Berita Acara", onClick: () => advance("Membuka Berita Acara…", `/c/${cycleId}/laporan`) },
    },
  };

  return (
    <GuideCue
      step={{ key: `periksa-${key}`, total: AUDITOR_STEPS, ...steps[key] }}
      onBack={key === "putuskan" ? () => setCompared(false) : key === "sanding" ? onCloseRow : undefined}
    />
  );
}
