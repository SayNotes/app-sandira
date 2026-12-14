/**
 * Konstanta inti algoritma dan batasan domain Sandira.
 * Sesuai Spesifikasi Teknis Bagian 11, 13, dan 15.
 */
export const CREDIT_QUOTA = 100;
export const MAX_VOTES_PER_PROPOSAL = 10;

/** Toleransi selisih pagu V1 vs V2 untuk status MATCHED (<= 20,00%) */
export const BUDGET_TOLERANCE = 0.2;

/** Ambang skor keyakinan Hybrid Semantic Matching */
export const AUTO_MATCH_THRESHOLD = 0.8;
export const REVIEW_MATCH_THRESHOLD = 0.55;

/** Batas maksimum skor apabila kedua lokasi spesifik berbeda (misal RW 03 vs RW 05) */
export const LOCATION_MISMATCH_CAP = 0.54;

/** Bobot komponen skor Lapis 2 */
export const MATCH_WEIGHT_TEXT = 0.6;
export const MATCH_WEIGHT_CATEGORY = 0.25;
export const MATCH_WEIGHT_LOCATION = 0.15;

/** Parameter Skor Kepatuhan Aspirasi */
export const TOP_N_FOR_SCORE = 10;
export const MODIFIED_WEIGHT = 0.5;

/** Hash awal (genesis) 64 karakter '0' untuk entri pertama audit_log tiap siklus */
export const GENESIS_HASH = "0".repeat(64);

/** Batas unggahan file Commit V2 */
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_IMPORT_ROWS = 1000;
export const PREVIEW_ROW_LIMIT = 20;

/** Batas panjang catatan Commit Message */
export const MIN_REASON_NOTE_LENGTH = 20;
export const MAX_REASON_NOTE_LENGTH = 1000;

/**
 * Alfabet 31 karakter tanpa huruf/angka ambigu (0, O, 1, I, L)
 * 31^12 ≈ 2^59,45 (~59 bit entropi)
 */
export const VOTER_TOKEN_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const VOTER_TOKEN_RAW_LENGTH = 12;

/** Durasi kedaluwarsa sesi (detik) */
export const STAFF_SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 jam
export const VOTER_SESSION_TTL_SECONDS = 2 * 60 * 60; // 2 jam

/** Batas percobaan login gagal */
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_WINDOW_MINUTES = 15;

/**
 * Batas peluncuran Simulasi 1-Klik per IP. Setiap peluncuran menyalin satu desa contoh lengkap
 * ke database, jadi tanpa batas satu orang bisa membanjiri database. Dibuat cukup longgar agar
 * satu ruang juri yang berbagi IP (NAT kampus/kantor) tetap leluasa mencoba.
 */
export const SANDBOX_LAUNCH_MAX_PER_WINDOW = 30;
export const SANDBOX_LAUNCH_WINDOW_MINUTES = 60;
