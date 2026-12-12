import { z } from "zod";
import {
  CREDIT_QUOTA,
  MAX_REASON_NOTE_LENGTH,
  MAX_VOTES_PER_PROPOSAL,
  MIN_REASON_NOTE_LENGTH,
} from "./constants";
import {
  CATEGORIES,
  CLARIFICATION_STATUSES,
  REASON_TAGS,
  REGION_TYPES,
  SANDBOX_SWITCHABLE_ROLES,
  USER_ROLES,
} from "./enums";

export const loginStaffSchema = z.object({
  email: z.string().trim().email("Alamat email belum lengkap atau salah ketik."),
  password: z.string().min(6, "Kata sandi minimal 6 huruf atau angka."),
});

export const loginVoterTokenSchema = z.object({
  cycleId: z.string().uuid("Tahun anggaran desa belum dipilih dengan benar."),
  token: z
    .string()
    .trim()
    .toUpperCase()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{12}$/.test(v), {
      message: "Kode suara keluarga harus 12 huruf/angka sesuai kartu yang dibagikan desa.",
    }),
});

export const sandboxSwitchRoleSchema = z.object({
  role: z.enum(SANDBOX_SWITCHABLE_ROLES, {
    errorMap: () => ({
      message: "Peran simulasi hanya tersedia untuk Warga Pemilih, Pengawas Desa (BPD), atau Perangkat Desa.",
    }),
  }),
  cycleId: z.string().uuid().optional(),
});

export const createRegionSchema = z.object({
  name: z.string().trim().min(3, "Nama desa atau kelurahan minimal 3 huruf.").max(120),
  type: z.enum(REGION_TYPES),
  district: z.string().trim().max(120).optional().nullable(),
  regency: z.string().trim().max(120).optional().nullable(),
  ceilingBudget: z.number().int().min(0, "Perkiraan dana desa tidak boleh kurang dari nol."),
});

export const createCycleSchema = z
  .object({
    regionId: z.string().uuid("Desa atau kelurahan belum dipilih dengan benar."),
    year: z.number().int().min(2020).max(2100),
    creditQuota: z.number().int().min(10).max(1000).default(CREDIT_QUOTA),
    votingOpensAt: z.string().datetime().optional().nullable(),
    votingClosesAt: z.string().datetime().optional().nullable(),
  })
  .refine(
    (d) => {
      if (d.votingOpensAt && d.votingClosesAt) {
        return new Date(d.votingClosesAt).getTime() > new Date(d.votingOpensAt).getTime();
      }
      return true;
    },
    {
      message: "Waktu selesai pemungutan suara harus setelah waktu mulai.",
      path: ["votingClosesAt"],
    },
  );

export const generateTokensSchema = z.object({
  count: z.number().int().min(1).max(500, "Maksimal 500 kartu suara keluarga dalam sekali buat."),
  prefix: z
    .string()
    .trim()
    .max(20)
    .regex(
      /^[A-Za-z0-9_-]*$/,
      "Kode wilayah (contoh: RW01) hanya boleh berisi huruf, angka, garis bawah, atau tanda hubung.",
    )
    .default("RW01"),
});

export const createProposalSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Nama usulan minimal 5 huruf.")
    .max(200, "Nama usulan maksimal 200 huruf."),
  description: z.string().trim().max(2000).optional().nullable(),
  category: z.enum(CATEGORIES),
  locationTag: z.string().trim().min(1, "Lokasi kegiatan wajib diisi (contoh: RT 02 / RW 01).").max(60),
  estBudget: z.number().int().positive("Perkiraan biaya harus lebih dari Rp0."),
  proposer: z.string().trim().max(120).optional().nullable(),
  code: z
    .string()
    .trim()
    .regex(/^USL-\d{4}-\d{3}$/, "Nomor usulan harus ditulis seperti contoh USL-2026-001.")
    .optional(),
});

export const updateProposalSchema = createProposalSchema.partial();

export const ballotAllocationItemSchema = z.object({
  proposalId: z.string().uuid("Usulan tidak dikenali."),
  votes: z
    .number()
    .int("Jumlah suara harus berupa angka bulat.")
    .min(0, "Jumlah suara tidak boleh kurang dari nol.")
    .max(MAX_VOTES_PER_PROPOSAL, `Maksimal ${MAX_VOTES_PER_PROPOSAL} suara untuk satu usulan.`),
});

export const submitVoteSchema = z.object({
  allocations: z.array(ballotAllocationItemSchema).max(500),
});

export const receiptCheckSchema = z.object({
  receiptHash: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-f0-9]{64}$/,
      "Kode tanda terima suara harus lengkap 64 huruf/angka seperti yang Anda salin setelah memilih.",
    ),
});

export const columnMappingSchema = z.object({
  title: z.string().min(1, "Pilih kolom mana yang berisi nama kegiatan."),
  budget: z.string().min(1, "Pilih kolom mana yang berisi nilai anggaran."),
  refCode: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  kind: z.string().optional().nullable(),
  fundingSource: z.string().optional().nullable(),
});

export const confirmUploadV2Schema = z.union([
  z.object({
    sample: z.literal(true),
  }),
  z.object({
    sample: z.literal(false).optional(),
    uploadKey: z.string().min(1, "File yang diunggah tidak ditemukan. Silakan pilih file lagi."),
    mapping: columnMappingSchema,
  }),
]);

export const diffReviewDecisionSchema = z.object({
  decision: z.enum(["CONFIRM", "REJECT"], {
    errorMap: () => ({ message: "Pilih keputusan pemeriksaan yang tersedia." }),
  }),
});

export const manualMatchSchema = z.object({
  droppedDiffId: z.string().uuid("Pilih salah satu usulan warga yang dicoret terlebih dahulu."),
  injectedDiffId: z.string().uuid("Pilih salah satu kegiatan tambahan baru terlebih dahulu."),
});

export const saveDiffReasonSchema = z.object({
  reasonTag: z.enum(REASON_TAGS, {
    errorMap: () => ({ message: "Pilih salah satu alasan perubahan anggaran." }),
  }),
  note: z
    .string()
    .trim()
    .min(
      MIN_REASON_NOTE_LENGTH,
      `Penjelasan alasan minimal ${MIN_REASON_NOTE_LENGTH} huruf agar jelas bagi warga.`,
    )
    .max(MAX_REASON_NOTE_LENGTH, `Penjelasan alasan maksimal ${MAX_REASON_NOTE_LENGTH} huruf.`),
  link: z
    .string()
    .trim()
    .url("Alamat tautan dokumen belum lengkap (contoh: https://desa.id/dokumen).")
    .refine((u) => u.startsWith("https://"), {
      message: "Alamat tautan dokumen harus diawali dengan https://.",
    })
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
});

export const createClarificationSchema = z.object({
  question: z
    .string()
    .trim()
    .min(10, "Tulis pertanyaan minimal 10 huruf agar mudah dipahami perangkat desa.")
    .max(600, "Pertanyaan maksimal 600 huruf."),
});

export const answerClarificationSchema = z.object({
  answer: z
    .string()
    .trim()
    .min(10, "Tulis jawaban minimal 10 huruf agar jelas bagi warga.")
    .max(1000, "Jawaban maksimal 1.000 huruf.")
    .optional(),
  status: z.enum(CLARIFICATION_STATUSES).default("ANSWERED"),
});

export const createStaffUserSchema = z.object({
  regionId: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8, "Kata sandi pengurus desa minimal 8 huruf atau angka."),
  role: z.enum(USER_ROLES),
});
