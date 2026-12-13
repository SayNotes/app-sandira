import type { CycleStatus } from "@sandira/shared";
import type { AdminCycleStats } from "./api/types";

export interface AdminTask {
  key: string;
  /** "urgent" menahan proses; "ready" berarti tinggal satu langkah lagi. */
  tone: "urgent" | "ready";
  title: string;
  desc: string;
  href: string;
  cta: string;
}

/** Menentukan apa yang perlu ditangani pengurus untuk satu tahun anggaran, sesuai syarat tiap tahap di server. */
export function adminTasks(cycle: { id: string; status: CycleStatus }, s: AdminCycleStats): AdminTask[] {
  const base = `/c/${cycle.id}`;
  const tasks: AdminTask[] = [];
  const add = (key: string, tone: AdminTask["tone"], title: string, desc: string, href: string, cta: string) =>
    tasks.push({ key: `${cycle.id}-${key}`, tone, title, desc, href, cta });

  switch (cycle.status) {
    case "DRAFT":
      if (s.proposalCount < 2)
        add("usulan", "urgent", s.proposalCount === 0 ? "Usulan warga belum dicatat" : "Usulan warga baru satu", "Perlu minimal 2 usulan sebelum pemilihan bisa dibuka.", `${base}/usulan`, "Catat usulan");
      if (s.tokenCount < 1) add("kartu", "urgent", "Kartu suara belum dibuat", "Setiap keluarga memerlukan satu kartu untuk memilih.", "#kartu-suara", "Buat kartu suara");
      if (tasks.length === 0) add("buka", "ready", "Pemilihan siap dibuka", `${s.proposalCount} usulan dan ${s.tokenCount} kartu suara sudah siap.`, base, "Periksa & buka");
      break;
    case "VOTING":
      if (s.tokenCount > 0 && s.ballotCount >= s.tokenCount)
        add("kunci", "ready", "Semua keluarga sudah memilih", "Hasil suara sudah bisa dikunci.", `${base}/v1`, "Kunci hasil suara");
      else add("pilih", "urgent", `${s.tokenCount - s.ballotCount} keluarga belum memilih`, "Ingatkan warga lewat ketua RT/RW sebelum hasil suara dikunci.", `${base}/voting`, "Lihat suara sementara");
      break;
    case "LOCKED":
      add("unggah", "urgent", "Anggaran akhir belum diunggah", "Perbandingan baru muncul setelah file APBDes diunggah.", `${base}/v2/unggah`, "Unggah anggaran");
      break;
    case "DIFFED":
      if (s.missingReason > 0)
        add("alasan", "urgent", `${s.missingReason} perubahan anggaran belum diberi penjelasan`, "Warga berhak tahu alasan usulan dicoret atau biayanya berubah.", `${base}/diff?status=NEEDS_REASON`, "Tulis penjelasan");
      if (s.pendingReview > 0)
        add("periksa", "urgent", `${s.pendingReview} kegiatan mirip menunggu pemeriksaan BPD`, "Berita Acara belum bisa diumumkan sebelum ini selesai.", `${base}/diff?status=PENDING`, "Lihat kegiatan");
      if (tasks.length === 0)
        add("terbit", "ready", s.reportCount > 0 ? "Berita Acara siap diumumkan" : "Berita Acara siap dibuat", "Semua penjelasan dan pemeriksaan sudah lengkap.", `${base}/laporan`, "Buka Berita Acara");
      break;
    case "PUBLISHED":
      break;
  }
  return tasks;
}
