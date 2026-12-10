export const ERROR_CODES = {
  AUTH_REQUIRED: { status: 401, defaultMessage: "Sesi tidak ditemukan atau telah kedaluwarsa. Silakan masuk kembali." },
  FORBIDDEN_ROLE: { status: 403, defaultMessage: "Peran Anda tidak memiliki izin untuk menjalankan tindakan ini." },
  TOKEN_INVALID: { status: 401, defaultMessage: "Token pemilih tidak valid, dicabut, atau bukan milik siklus anggaran ini." },
  CYCLE_INVALID_STATUS: { status: 409, defaultMessage: "Tindakan ini tidak dapat dilakukan pada status siklus anggaran saat ini." },
  VOTING_CLOSED: { status: 409, defaultMessage: "Pemungutan suara sedang ditutup atau berada di luar jadwal voting." },
  QV_BUDGET_EXCEEDED: { status: 400, defaultMessage: "Total kredit suara melebihi kuota yang tersedia." },
  QV_VOTES_OUT_OF_RANGE: { status: 400, defaultMessage: "Jumlah suara tiap usulan harus berupa bilangan bulat antara 0 hingga 10." },
  QV_DUPLICATE_PROPOSAL: { status: 400, defaultMessage: "Terdapat usulan ganda dalam satu pengiriman surat suara." },
  IMPORT_FILE_INVALID: { status: 400, defaultMessage: "Format berkas tidak didukung atau berkas rusak. Unggah berkas .csv atau .xlsx." },
  IMPORT_TOO_LARGE: { status: 413, defaultMessage: "Berkas melebihi batas ukuran 2 MB atau lebih dari 1.000 baris data." },
  IMPORT_HAS_ERRORS: { status: 400, defaultMessage: "Berkas anggaran masih memiliki galat pada baris data. Perbaiki baris yang ditandai." },
  DIFF_ROW_NOT_ELIGIBLE: { status: 409, defaultMessage: "Baris perbandingan ini tidak memenuhi syarat untuk tindakan tersebut." },
  VALIDATION_ERROR: { status: 400, defaultMessage: "Data yang dikirimkan belum sesuai ketentuan." },
  NOT_FOUND: { status: 404, defaultMessage: "Data yang diminta tidak ditemukan." },
  RATE_LIMITED: { status: 429, defaultMessage: "Terlalu banyak percobaan dalam waktu singkat. Coba lagi beberapa menit kemudian." },
  INTERNAL_ERROR: { status: 500, defaultMessage: "Terjadi gangguan pada server. Silakan muat ulang atau coba kembali." },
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
