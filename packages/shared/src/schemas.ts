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
  email: z.string().trim().email("Format alamat email belum valid."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter."),
});

export const loginVoterTokenSchema = z.object({
  cycleId: z.string().uuid("ID siklus anggaran tidak valid."),
  token: z
    .string()
    .trim()
    .toUpperCase()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{12}$/.test(v), {
      message: "Token pemilih harus 12 karakter valid (format XXXX-XXXX-XXXX tanpa huruf O/0/I/1/L).",
    }),
});

export const sandboxSwitchRoleSchema = z.object({
  role: z.enum(SANDBOX_SWITCHABLE_ROLES, {
    errorMap: () => ({ message: "Peran sandbox harus WARGA, AUDITOR, atau PERANGKAT." }),
  }),
  cycleId: z.string().uuid().optional(),
});

export const createRegionSchema = z.object({
  name: z.string().trim().min(3, "Nama wilayah minimal 3 karakter.").max(120),
  type: z.enum(REGION_TYPES),
  district: z.string().trim().max(120).optional().nullable(),
  regency: z.string().trim().max(120).optional().nullable(),
  ceilingBudget: z.number().int().min(0, "Pagu indikatif tidak boleh negatif."),
});

export const createCycleSchema = z
  .object({
    regionId: z.string().uuid("ID wilayah tidak valid."),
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
    { message: "Waktu tutup voting harus setelah waktu buka voting.", path: ["votingClosesAt"] },
  );

export const generateTokensSchema = z.object({
  count: z.number().int().min(1).max(500, "Maksimal 500 token dalam satu pembangkitan."),
  prefix: z
    .string()
    .trim()
    .max(20)
    .regex(/^[A-Za-z0-9_-]*$/, "Prefiks label hanya boleh berisi huruf, angka, garis bawah, atau tanda hubung.")
    .default("RW01"),
});

export const createProposalSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Judul usulan minimal 5 karakter.")
    .max(200, "Judul usulan maksimal 200 karakter."),
  description: z.string().trim().max(2000).optional().nullable(),
  category: z.enum(CATEGORIES),
  locationTag: z.string().trim().min(1, "Lokasi usulan wajib diisi.").max(60),
  estBudget: z.number().int().positive("Estimasi biaya harus lebih dari Rp0."),
  proposer: z.string().trim().max(120).optional().nullable(),
  code: z
    .string()
    .trim()
    .regex(/^USL-\d{4}-\d{3}$/, "Kode usulan harus berpola USL-YYYY-NNN.")
    .optional(),
});

export const updateProposalSchema = createProposalSchema.partial();

export const ballotAllocationItemSchema = z.object({
  proposalId: z.string().uuid("ID usulan tidak valid."),
  votes: z
    .number()
    .int("Jumlah suara harus bilangan bulat.")
    .min(0, "Jumlah suara tidak boleh negatif.")
    .max(MAX_VOTES_PER_PROPOSAL, `Maksimal ${MAX_VOTES_PER_PROPOSAL} suara per usulan.`),
});

export const submitVoteSchema = z.object({
  allocations: z.array(ballotAllocationItemSchema).max(500),
});

export const receiptCheckSchema = z.object({
  receiptHash: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-f0-9]{64}$/, "Bukti suara harus berupa hash SHA-256 64 karakter heksadesimal."),
});

export const columnMappingSchema = z.object({
  title: z.string().min(1, "Kolom nama kegiatan wajib dipetakan."),
  budget: z.string().min(1, "Kolom pagu anggaran wajib dipetakan."),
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
    uploadKey: z.string().min(1, "Kunci unggahan tidak ditemukan."),
    mapping: columnMappingSchema,
  }),
]);

export const diffReviewDecisionSchema = z.object({
  decision: z.enum(["CONFIRM", "REJECT"], {
    errorMap: () => ({ message: "Keputusan review harus CONFIRM atau REJECT." }),
  }),
});

export const manualMatchSchema = z.object({
  droppedDiffId: z.string().uuid("ID baris usulan dicoret (DROPPED) tidak valid."),
  injectedDiffId: z.string().uuid("ID baris proyek sisipan (INJECTED) tidak valid."),
});

export const saveDiffReasonSchema = z.object({
  reasonTag: z.enum(REASON_TAGS, {
    errorMap: () => ({ message: "Pilih salah satu kategori alasan resmi." }),
  }),
  note: z
    .string()
    .trim()
    .min(
      MIN_REASON_NOTE_LENGTH,
      `Catatan alasan resmi minimal ${MIN_REASON_NOTE_LENGTH} karakter agar informatif bagi warga.`,
    )
    .max(MAX_REASON_NOTE_LENGTH, `Catatan alasan resmi maksimal ${MAX_REASON_NOTE_LENGTH} karakter.`),
  link: z
    .string()
    .trim()
    .url("Tautan berita acara harus berupa URL yang valid.")
    .refine((u) => u.startsWith("https://"), {
      message: "Tautan berita acara wajib menggunakan protokol aman https://.",
    })
    .optional()
    .nullable()
    .or(z.literal("").transform(() => null)),
});

export const createClarificationSchema = z.object({
  question: z
    .string()
    .trim()
    .min(10, "Pertanyaan klarifikasi minimal 10 karakter.")
    .max(600, "Pertanyaan klarifikasi maksimal 600 karakter."),
});

export const answerClarificationSchema = z.object({
  answer: z
    .string()
    .trim()
    .min(10, "Jawaban klarifikasi minimal 10 karakter.")
    .max(1000, "Jawaban klarifikasi maksimal 1.000 karakter.")
    .optional(),
  status: z.enum(CLARIFICATION_STATUSES).default("ANSWERED"),
});

export const createStaffUserSchema = z.object({
  regionId: z.string().uuid().optional().nullable(),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8, "Kata sandi akun staf minimal 8 karakter."),
  role: z.enum(USER_ROLES),
});
