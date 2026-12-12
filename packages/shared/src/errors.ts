export const ERROR_CODES = {
  AUTH_REQUIRED: { status: 401, defaultMessage: "Waktu masuk Anda sudah habis. Silakan masuk kembali." },
  FORBIDDEN_ROLE: { status: 403, defaultMessage: "Akun Anda tidak bertugas untuk melakukan bagian ini." },
  TOKEN_INVALID: { status: 401, defaultMessage: "Kode suara tidak cocok atau bukan untuk desa/tahun anggaran ini. Periksa kembali kartu kode Anda." },
  CYCLE_INVALID_STATUS: { status: 409, defaultMessage: "Tindakan ini belum bisa dilakukan atau tahapnya sudah lewat." },
  VOTING_CLOSED: { status: 409, defaultMessage: "Waktu pemilihan suara warga belum dibuka atau sudah ditutup." },
  QV_BUDGET_EXCEEDED: { status: 400, defaultMessage: "Poin suara yang dipakai melebihi jatah 100 poin. Kurangi suara pada salah satu usulan." },
  QV_VOTES_OUT_OF_RANGE: { status: 400, defaultMessage: "Jumlah suara tiap usulan harus berupa angka utuh antara 0 sampai 10." },
  QV_DUPLICATE_PROPOSAL: { status: 400, defaultMessage: "Ada usulan yang tercatat dua kali. Muat ulang halaman lalu coba lagi." },
  IMPORT_FILE_INVALID: { status: 400, defaultMessage: "File tidak dapat dibaca. Gunakan file Excel (.xlsx) atau CSV (.csv)." },
  IMPORT_TOO_LARGE: { status: 413, defaultMessage: "Ukuran file terlalu besar (maksimal 2 MB atau 1.000 baris kegiatan)." },
  IMPORT_HAS_ERRORS: { status: 400, defaultMessage: "Masih ada baris data anggaran yang perlu diperbaiki. Lihat tanda merah pada tabel." },
  DIFF_ROW_NOT_ELIGIBLE: { status: 409, defaultMessage: "Baris kegiatan ini tidak memerlukan tindakan tersebut." },
  VALIDATION_ERROR: { status: 400, defaultMessage: "Ada isian yang belum lengkap atau belum sesuai. Mohon periksa kembali." },
  NOT_FOUND: { status: 404, defaultMessage: "Data yang Anda cari tidak ditemukan." },
  RATE_LIMITED: { status: 429, defaultMessage: "Terlalu banyak percobaan gagal. Mohon tunggu beberapa menit lalu coba lagi." },
  INTERNAL_ERROR: { status: 500, defaultMessage: "Terjadi kendala pada sistem. Silakan muat ulang halaman dan coba lagi." },
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export class SandiraError extends Error {
  public readonly code: ErrorCode;
  public readonly status: number;
  public readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, message?: string, details?: Record<string, unknown>) {
    const meta = ERROR_CODES[code];
    super(message ?? meta.defaultMessage);
    this.name = "SandiraError";
    this.code = code;
    this.status = meta.status;
    this.details = details;
  }

  toResponseBody(): {
    error: {
      code: ErrorCode;
      message: string;
      details?: Record<string, unknown>;
    };
  } {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.details ? { details: this.details } : {}),
      },
    };
  }
}
