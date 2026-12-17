"use client";

import { useState } from "react";
import { ArrowRight, ClipboardCheck, FileUp, Vote } from "lucide-react";
import { ROLE_LABELS, type SandboxRole } from "@sandira/shared/enums";
import { GuideCue, preparePractice, useGuide } from "../guide";
import type { GuideStep } from "../spotlight-guide";

const ORDER = ["mulai", "pilih", "poin", "bagi", "simpan", "yakin", "selesai"] as const;
type StepKey = (typeof ORDER)[number];

/** Pembuka & penutup tidak dihitung sebagai langkah. */
const TOTAL = ORDER.length - 2;

const ROLES: Array<{ role: SandboxRole; icon: typeof Vote; desc: string }> = [
  { role: "WARGA", icon: Vote, desc: "Memilih usulan yang paling dibutuhkan desa." },
  { role: "PERANGKAT", icon: FileUp, desc: "Mengunggah anggaran dan menjelaskan perubahannya." },
  { role: "AUDITOR", icon: ClipboardCheck, desc: "Memeriksa kegiatan yang mirip dan menerbitkan Berita Acara." },
];

/**
 * Latihan terpandu babak warga (khusus mode latihan), sekaligus pemilih peran. Pengguna memberi suara, membagi poin,
 * lalu menyimpan lewat tombol asli halaman; panduan hanya membaca keadaan halaman dan tidak mengisi pilihan sendiri.
 */
export function VotingGuide({
  cycleId,
  regionName,
  titles,
  votes,
  quota,
  remaining,
  panel,
  dirty,
  saving,
}: {
  cycleId: string;
  regionName: string;
  /** Judul & suara dua usulan teratas, yang dipakai sebagai bahan latihan. */
  titles: [string, string];
  votes: [number, number];
  quota: number;
  remaining: number;
  panel: null | "check" | "done";
  /** Masih ada pilihan yang belum disimpan. */
  dirty: boolean;
  saving: boolean;
}) {
  const { advance, close } = useGuide();
  const [at, setAt] = useState<StepKey>("mulai");
  // Dua langkah terakhir mengikuti panel "Periksa pilihan Anda", jadi tombol "ubah lagi" otomatis mundur selangkah.
  const key: StepKey = panel === "check" ? "yakin" : panel === "done" ? "selesai" : at;
  const index = ORDER.indexOf(key);
  const go = (to: StepKey) => () => setAt(to);

  const toOfficer = () =>
    advance("Mengunci hasil suara warga…", `/c/${cycleId}/v2/unggah`, () => preparePractice(cycleId, "PERANGKAT"));
  const toAuditor = () =>
    advance("Menyiapkan perbandingan anggaran…", `/c/${cycleId}/diff`, () => preparePractice(cycleId, "AUDITOR"));
  const start: Record<SandboxRole, () => void> = { WARGA: go("pilih"), PERANGKAT: toOfficer, AUDITOR: toAuditor };

  const [firstVotes, secondVotes] = votes;
  const outOfPoints = secondVotes === 0 && remaining === 0;

  const steps: Record<StepKey, Omit<GuideStep, "key" | "number" | "total">> = {
    mulai: {
      title: "Mau berlatih sebagai siapa?",
      body: (
        <>
          <p>Ini {regionName}, desa contoh. Semua datanya bebas dicoba. Ikuti petunjuknya dan tekan bagian layar yang terang.</p>
          <ul className="mt-4 grid gap-2">
            {ROLES.map(({ role, icon: Icon, desc }) => (
              <li key={role}>
                <button
                  type="button"
                  onClick={start[role]}
                  className="group flex w-full items-center gap-3 rounded-2xl border border-line-strong p-3 text-left transition hover:border-sky hover:bg-sky-50"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 transition group-hover:bg-sky group-hover:text-white">
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block leading-tight font-bold text-ink">{ROLE_LABELS[role]}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-muted">{desc}</span>
                  </span>
                  <ArrowRight className="size-4 text-muted transition group-hover:text-sky-700" />
                </button>
              </li>
            ))}
          </ul>
        </>
      ),
      secondary: { label: "Coba sendiri tanpa panduan", onClick: close },
    },
    pilih: {
      target: ["usulan-1"],
      pointAt: firstVotes === 0 ? ["usulan-1-angka"] : undefined,
      interactive: true,
      title: "Beri suara untuk usulan ini",
      body: (
        <>
          Warga mengusulkan “{titles[0]}”. Ketuk <b className="text-ink">angka 3</b> untuk memberinya 3 suara.
        </>
      ),
      success: firstVotes > 0 ? <>Anda memberi {firstVotes} suara. Jumlahnya masih bisa diubah.</> : undefined,
      primary: { label: "Lanjut", onClick: go("poin"), disabled: firstVotes === 0 },
    },
    poin: {
      target: ["poin-hp", "poin"],
      title: `${firstVotes} suara memakai ${firstVotes * firstVotes} poin`,
      body: (
        <>
          Setiap keluarga punya {quota} poin dan sisa Anda sekarang {remaining}. Makin banyak suara untuk satu usulan, makin besar poin yang dipakai.
        </>
      ),
      primary: { label: "Lanjut", onClick: go("bagi") },
    },
    bagi: {
      target: ["usulan-2"],
      pointAt: secondVotes === 0 && !outOfPoints ? ["usulan-2-angka"] : undefined,
      interactive: true,
      title: "Bagi poin ke usulan lain",
      body: outOfPoints ? (
        <>Poin Anda sudah habis untuk usulan pertama. Anda boleh lanjut, atau kembali dan kurangi suaranya supaya bisa dibagi.</>
      ) : (
        <>
          Anda boleh memilih lebih dari satu. Beri suara juga untuk “{titles[1]}”, berapa pun jumlahnya.
        </>
      ),
      success: secondVotes > 0 ? <>Sekarang dua usulan mendapat suara Anda. Sisa {remaining} poin tidak harus dihabiskan.</> : undefined,
      primary: { label: "Lanjut", onClick: go("simpan"), disabled: secondVotes === 0 && !outOfPoints },
    },
    simpan: dirty
      ? {
          target: ["simpan"],
          pointAt: ["simpan"],
          interactive: true,
          title: "Simpan pilihan Anda",
          body: "Tekan tombol merah ini. Pilihan Anda ditampilkan dulu supaya bisa diperiksa.",
        }
      : {
          target: ["simpan"],
          title: "Pilihan ini sudah tersimpan",
          body: "Tombol merah dipakai untuk menyimpan. Karena tidak ada yang berubah, Anda tidak perlu menekannya lagi.",
          primary: { label: "Lanjut", onClick: go("selesai") },
        },
    yakin: {
      target: ["periksa"],
      pointAt: ["periksa-simpan"],
      interactive: true,
      title: "Periksa, lalu simpan",
      body: "Kalau sudah benar, tekan “Ya, simpan pilihan”.",
    },
    selesai: {
      target: ["bukti-panel", "bukti"],
      title: "Suara Anda sudah tersimpan",
      body: "Kode ini buktinya. Saat pemilihan sungguhan caranya sama, dengan kartu kode dari ketua RT/RW. Berikutnya, lihat cara perangkat desa mengunggah anggaran.",
      primary: { label: "Lanjut jadi perangkat desa", onClick: toOfficer },
      secondary: { label: "Selesai", onClick: close },
    },
  };

  const previous = key === "poin" || key === "bagi" || key === "simpan" ? ORDER[index - 1] : undefined;
  return (
    <GuideCue
      step={{ key: `warga-${key}`, number: index > 0 && index <= TOTAL ? index : undefined, total: TOTAL, ...steps[key] }}
      waiting={saving ? "Menyimpan pilihan Anda…" : null}
      onBack={previous ? go(previous) : undefined}
    />
  );
}
