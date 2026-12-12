import type { AuditAction } from "@sandira/shared/enums";

export const AUDIT_LABELS: Record<AuditAction, string> = {
  CYCLE_CREATED: "Musyawarah anggaran tahunan dimulai",
  VOTING_OPENED: "Pemilihan usulan untuk warga dibuka",
  BALLOT_SUBMITTED: "Suara warga masuk dan tercatat",
  V1_LOCKED: "Hasil suara warga dikunci permanen",
  V2_IMPORTED: "Dokumen anggaran akhir desa diunggah",
  DIFF_COMPUTED: "Usulan warga & anggaran akhir selesai dibandingkan",
  MATCH_CONFIRMED: "Pengawas BPD menyatakan dua kegiatan ini sama",
  MATCH_REJECTED: "Pengawas BPD menyatakan dua kegiatan ini berbeda",
  MATCH_MANUAL: "Pengawas BPD memasangkan usulan dengan kegiatan anggaran",
  REASON_SET: "Perangkat desa mengisi alasan perubahan",
  CLARIFICATION_ASKED: "Warga mengirim pertanyaan ke perangkat desa",
  CLARIFICATION_ANSWERED: "Perangkat desa menjawab pertanyaan warga",
  REPORT_GENERATED: "Laporan Berita Acara resmi dibuat",
  CYCLE_PUBLISHED: "Laporan akhir resmi diumumkan ke warga",
};

export const STAGE_COPY = {
  DRAFT: { title: "1. Catat Usulan Warga", actor: "Perangkat Desa" },
  VOTING: { title: "2. Warga Memilih Usulan", actor: "Warga (Perwakilan KK)" },
  LOCKED: { title: "3. Hasil Suara Dikunci", actor: "Pengurus Desa" },
  DIFFED: { title: "4. Bandingkan Anggaran", actor: "Perangkat & BPD" },
  PUBLISHED: { title: "5. Laporan Resmi Terbit", actor: "Pengurus Desa" },
} as const;
