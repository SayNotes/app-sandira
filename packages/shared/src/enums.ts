export const REGION_TYPES = ["DESA", "KELURAHAN"] as const;
export type RegionType = (typeof REGION_TYPES)[number];

export const USER_ROLES = ["AUDITOR", "PERANGKAT", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const APP_ROLES = ["PUBLIK", "WARGA", "AUDITOR", "PERANGKAT", "ADMIN"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const SANDBOX_SWITCHABLE_ROLES = ["WARGA", "AUDITOR", "PERANGKAT"] as const;
export type SandboxRole = (typeof SANDBOX_SWITCHABLE_ROLES)[number];

export const CYCLE_STATUSES = ["DRAFT", "VOTING", "LOCKED", "DIFFED", "PUBLISHED"] as const;
export type CycleStatus = (typeof CYCLE_STATUSES)[number];

export const CATEGORIES = [
  "INFRASTRUKTUR",
  "KESEHATAN",
  "PENDIDIKAN",
  "EKONOMI",
  "SOSIAL_BUDAYA",
  "LINGKUNGAN_BENCANA",
  "PEMERINTAHAN",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const ITEM_KINDS = ["USULAN", "RUTIN", "WAJIB"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const DIFF_STATUSES = [
  "MATCHED",
  "MODIFIED",
  "DROPPED",
  "INJECTED",
  "OUT_OF_SCOPE",
] as const;
export type DiffStatus = (typeof DIFF_STATUSES)[number];

export const MATCH_METHODS = ["CODE", "AUTO", "MANUAL", "NONE"] as const;
export type MatchMethod = (typeof MATCH_METHODS)[number];

export const REVIEW_STATES = ["NOT_REQUIRED", "PENDING", "CONFIRMED", "REJECTED"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];

export const REASON_TAGS = [
  "KETERBATASAN_PAGU",
  "KEWENANGAN_KABUPATEN",
  "TANGGAP_DARURAT",
  "DUPLIKASI_PROGRAM",
  "PRIORITAS_NASIONAL",
  "LAINNYA",
] as const;
export type ReasonTag = (typeof REASON_TAGS)[number];

export const CLARIFICATION_STATUSES = ["OPEN", "ANSWERED", "CLOSED"] as const;
export type ClarificationStatus = (typeof CLARIFICATION_STATUSES)[number];

export const AUDIT_ACTIONS = [
  "CYCLE_CREATED",
  "VOTING_OPENED",
  "BALLOT_SUBMITTED",
  "V1_LOCKED",
  "V2_IMPORTED",
  "DIFF_COMPUTED",
  "MATCH_CONFIRMED",
  "MATCH_REJECTED",
  "MATCH_MANUAL",
  "REASON_SET",
  "CLARIFICATION_ASKED",
  "CLARIFICATION_ANSWERED",
  "REPORT_GENERATED",
  "CYCLE_PUBLISHED",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** Label Bahasa Indonesia untuk tampilan UI & PDF */
export const CATEGORY_LABELS: Record<Category, string> = {
  INFRASTRUKTUR: "Infrastruktur",
  KESEHATAN: "Kesehatan",
  PENDIDIKAN: "Pendidikan",
  EKONOMI: "Ekonomi & UMKM",
  SOSIAL_BUDAYA: "Sosial & Budaya",
  LINGKUNGAN_BENCANA: "Lingkungan & Bencana",
  PEMERINTAHAN: "Pemerintahan",
};

export const DIFF_STATUS_LABELS: Record<DiffStatus, string> = {
  MATCHED: "Terealisasi",
  MODIFIED: "Berubah Pagu",
  DROPPED: "Dicoret",
  INJECTED: "Sisipan",
  OUT_OF_SCOPE: "Di Luar Cakupan",
};

export const REASON_TAG_LABELS: Record<ReasonTag, string> = {
  KETERBATASAN_PAGU: "Keterbatasan Pagu Anggaran",
  KEWENANGAN_KABUPATEN: "Kewenangan Kabupaten/Provinsi",
  TANGGAP_DARURAT: "Tanggap Darurat / Mendesak",
  DUPLIKASI_PROGRAM: "Duplikasi dengan Program Lain",
  PRIORITAS_NASIONAL: "Penyesuaian Prioritas Nasional",
  LAINNYA: "Alasan Teknis Lainnya",
};

export const CYCLE_STATUS_LABELS: Record<CycleStatus, string> = {
  DRAFT: "Draf Usulan",
  VOTING: "Pemungutan Suara QV",
  LOCKED: "Commit V1 Terkunci",
  DIFFED: "Telaah Diff V1 vs V2",
  PUBLISHED: "Berita Acara Terbit",
};

export const ROLE_LABELS: Record<AppRole, string> = {
  PUBLIK: "Publik",
  WARGA: "Warga (Pemilih KK)",
  AUDITOR: "Publik-Auditor (BPD)",
  PERANGKAT: "Perangkat Desa",
  ADMIN: "Admin Desa",
};
