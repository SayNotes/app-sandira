"use client";

import { useState } from "react";
import { GuideCue } from "../guide";
import type { GuideStep } from "../spotlight-guide";
import { OFFICER_STEPS } from "./diff-guide";

/** Babak perangkat desa, bagian pertama: mengunggah anggaran akhir. Lanjutannya ReasonGuide di halaman Bandingkan. */
export function UploadGuide({ regionName, rowCount, reading, saving }: { regionName: string; rowCount: number | null; reading: boolean; saving: boolean }) {
  const [started, setStarted] = useState(false);
  const [checked, setChecked] = useState(false);
  const key = !started ? "mulai" : rowCount === null ? "pilih" : !checked ? "baca" : "simpan";

  const steps: Record<typeof key, Omit<GuideStep, "key">> = {
    mulai: {
      title: "Sekarang Anda perangkat desa",
      body: <>Warga {regionName} sudah selesai memilih dan hasilnya dikunci. Tugas Anda mengunggah anggaran akhir, lalu menjelaskan apa yang berubah.</>,
      primary: { label: "Mulai", onClick: () => setStarted(true) },
    },
    pilih: {
      number: 1,
      target: ["contoh-anggaran"],
      pointAt: ["contoh-anggaran"],
      interactive: true,
      title: "Ambil dokumen anggaran",
      body: "Biasanya Anda memilih file Excel dari komputer. Untuk latihan, pakai contoh yang sudah disediakan.",
    },
    baca: {
      number: 2,
      target: ["hasil-baca"],
      title: "Isi tabel sudah terbaca",
      body: <>Ada {rowCount} kegiatan di dalamnya. Kalau ada angka atau jenis yang salah tulis, barisnya ditandai merah di sini sebelum disimpan.</>,
      primary: { label: "Lanjut", onClick: () => setChecked(true) },
    },
    simpan: {
      number: 3,
      target: ["simpan-anggaran"],
      pointAt: ["simpan-anggaran"],
      interactive: true,
      title: "Simpan dan bandingkan",
      body: "Tekan tombol merah. Anggaran langsung disandingkan dengan pilihan warga.",
    },
  };

  return (
    <GuideCue
      step={{ key: `unggah-${key}`, total: OFFICER_STEPS, ...steps[key] }}
      waiting={saving ? "Membandingkan dengan usulan warga…" : reading ? "Membaca isi tabel…" : null}
      onBack={key === "simpan" ? () => setChecked(false) : undefined}
    />
  );
}
