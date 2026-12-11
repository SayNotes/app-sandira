import type { AuditAction } from "@sandira/shared/enums";

export const AUDIT_LABELS: Record<AuditAction, string> = {
  CYCLE_CREATED: "Siklus anggaran dibuat",
  VOTING_OPENED: "Voting QV dibuka",
  BALLOT_SUBMITTED: "Surat suara masuk",
  V1_LOCKED: "Commit V1 dikunci",
  V2_IMPORTED: "APBDes final (V2) diunggah",
  DIFF_COMPUTED: "Perbandingan V1 vs V2 dihitung",
  MATCH_CONFIRMED: "Auditor mengonfirmasi pasangan",
  MATCH_REJECTED: "Auditor menolak pasangan",
  MATCH_MANUAL: "Auditor memasangkan manual",
  REASON_SET: "Alasan resmi diisi",
  CLARIFICATION_ASKED: "Warga meminta klarifikasi",
  CLARIFICATION_ANSWERED: "Perangkat menjawab klarifikasi",
  REPORT_GENERATED: "Berita Acara dibuat",
  CYCLE_PUBLISHED: "Siklus diterbitkan",
};

export const STAGE_COPY = {
  DRAFT: { title: "Usulan dicatat", actor: "Perangkat Desa" },
  VOTING: { title: "Voting QV", actor: "Warga" },
  LOCKED: { title: "Commit V1 dikunci", actor: "Admin" },
  DIFFED: { title: "V1 vs V2 dibandingkan", actor: "Perangkat Desa" },
  PUBLISHED: { title: "Berita Acara terbit", actor: "Admin" },
} as const;
