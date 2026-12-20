import type { Category, ItemKind, ReasonTag, RegionType } from "@sandira/shared";
import { CASE_REGIONS, type CaseSlug } from "./regions";

export interface SeedProposalDef {
  code: string;
  title: string;
  description: string;
  category: Category;
  locationTag: string;
  estBudget: number;
  proposer: string;
  qvTotalVotes: number;
  qvVoterCount: number;
  /** Penjelasan resmi bila usulan ini dicoret; wajib ada pada contoh yang sudah terbit. */
  sampleReason?: SeedReasonDef;
}

export interface SeedReasonDef {
  tag: ReasonTag;
  note: string;
  link?: string;
}

export interface SeedV2ItemDef {
  sourceRow: number;
  refCode?: string | null;
  title: string;
  rawBidang: string;
  category: Category;
  locationTag: string;
  finalBudget: number;
  kind: ItemKind;
  fundingSource: string;
  sampleReason?: SeedReasonDef;
}

export interface CaseStudyDefinition {
  slug: CaseSlug;
  badge: string;
  headline: string;
  summary: string;
  region: {
    name: string;
    type: RegionType;
    district: string;
    regency: string;
    ceilingBudget: number;
  };
  year: number;
  /** Tahap contoh publiknya. PUBLISHED: Berita Acara sudah terbit dan bisa dicek keasliannya. */
  publicStage: "DIFFED" | "PUBLISHED";
  simulatedBallotCount: number;
  proposalsV1: SeedProposalDef[];
  itemsV2: SeedV2ItemDef[];
}

export const DEMO_STAFF_ACCOUNTS = [
  {
    name: "Rina Kartika (Admin Desa)",
    email: "admin@sandira.id",
    passwordPlain: "Sandira2026!",
    role: "ADMIN" as const,
  },
  {
    name: "Budi Santoso (Kaur Perencanaan)",
    email: "perangkat@sandira.id",
    passwordPlain: "Sandira2026!",
    role: "PERANGKAT" as const,
  },
  {
    name: "Hendra Wijaya (Ketua BPD / Auditor)",
    email: "auditor@sandira.id",
    passwordPlain: "Sandira2026!",
    role: "AUDITOR" as const,
  },
] as const;

export const DEMO_VOTER_TOKENS: Record<CaseStudyDefinition["slug"], readonly string[]> = {
  // Alfabet token tanpa 0/O/1/I/L (VOTER_TOKEN_ALPHABET), jadi tahun & "TMBL" tidak bisa dipakai.
  "sukamaju-2026": ["SKMJ-WRG2-QV26", "SKMJ-WRG3-QV26", "SKMJ-WRG4-QV26"],
  "tembalang-2026": ["TMBG-WRG2-QV26", "TMBG-WRG3-QV26"],
  "wanasari-2026": ["WNSR-WRG2-QV26", "WNSR-WRG3-QV26"],
};

export const CASE_STUDIES: readonly CaseStudyDefinition[] = [
  {
    slug: "sukamaju-2026",
    badge: "Contoh Utama",
    headline: "Anggaran Desa Sukamaju 2026",
    summary:
      "Dua usulan penting warga dicoret, biaya jalan tani dipotong separuh, muncul dua kegiatan baru Rp380 juta, dan satu kegiatan air bersih perlu dicek BPD.",
    region: {
      ...CASE_REGIONS["sukamaju-2026"],
      ceilingBudget: 1_850_000_000,
    },
    year: 2026,
    publicStage: "DIFFED",
    simulatedBallotCount: 148,
    proposalsV1: [
      {
        code: "USL-2026-001",
        title: "Perbaikan Drainase RW 03",
        description:
          "Perbaikan saluran drainase sepanjang 240 meter di RW 03 yang meluap setiap musim hujan.",
        category: "INFRASTRUKTUR",
        locationTag: "RW 03",
        estBudget: 180_000_000,
        proposer: "Musyawarah RW 03",
        qvTotalVotes: 96,
        qvVoterCount: 34,
      },
      {
        code: "USL-2026-002",
        title: "Renovasi Posyandu Melati",
        description:
          "Perbaikan atap bocor, ruang timbang balita, dan sanitasi Posyandu Melati di Dusun I.",
        category: "KESEHATAN",
        locationTag: "DUSUN I",
        estBudget: 120_000_000,
        proposer: "Musdus I & Kader Posyandu",
        qvTotalVotes: 95,
        qvVoterCount: 33,
      },
      {
        code: "USL-2026-003",
        title: "Pavingisasi Jalan Tani Dusun II",
        description:
          "Pemasangan paving jalan usaha tani sepanjang 450 meter untuk akses angkut hasil panen Dusun II.",
        category: "INFRASTRUKTUR",
        locationTag: "DUSUN II",
        estBudget: 250_000_000,
        proposer: "Musdus II & Kelompok Tani",
        qvTotalVotes: 86,
        qvVoterCount: 29,
      },
      {
        code: "USL-2026-004",
        title: "Pembangunan Talud Sungai Dusun III",
        description:
          "Talud penahan tebing sungai sepanjang 120 meter untuk mencegah longsor permukiman Dusun III.",
        category: "LINGKUNGAN_BENCANA",
        locationTag: "DUSUN III",
        estBudget: 210_000_000,
        proposer: "Musdus III",
        qvTotalVotes: 84,
        qvVoterCount: 28,
      },
      {
        code: "USL-2026-005",
        title: "Penerangan Jalan Umum Tenaga Surya RW 05",
        description: "Pemasangan 18 titik lampu jalan tenaga surya di jalur poros gelap RW 05.",
        category: "INFRASTRUKTUR",
        locationTag: "RW 05",
        estBudget: 95_000_000,
        proposer: "Musyawarah RW 05",
        qvTotalVotes: 58,
        qvVoterCount: 21,
      },
      {
        code: "USL-2026-006",
        title: "Pelatihan UMKM Olahan Pangan",
        description:
          "Pelatihan pengemasan higienis, izin PIRT, dan pemasaran produk olahan pangan warga.",
        category: "EKONOMI",
        locationTag: "SELURUH WILAYAH",
        estBudget: 40_000_000,
        proposer: "PKK & Forum UMKM Desa",
        qvTotalVotes: 50,
        qvVoterCount: 19,
      },
      {
        code: "USL-2026-007",
        title: "Sumur Bor Air Bersih RW 01",
        description:
          "Pembuatan sumur bor dalam dan tandon distribusi air bersih musim kemarau bagi 85 KK RW 01.",
        category: "INFRASTRUKTUR",
        locationTag: "RW 01",
        estBudget: 150_000_000,
        proposer: "Musyawarah RW 01",
        qvTotalVotes: 41,
        qvVoterCount: 15,
      },
      {
        code: "USL-2026-008",
        title: "Bantuan Alat Permainan Edukatif PAUD",
        description:
          "Pengadaan paket alat permainan edukatif dalam dan luar ruang untuk PAUD Tunas Harapan.",
        category: "PENDIDIKAN",
        locationTag: "SELURUH WILAYAH",
        estBudget: 35_000_000,
        proposer: "Komite PAUD Desa",
        qvTotalVotes: 33,
        qvVoterCount: 13,
      },
      {
        code: "USL-2026-009",
        title: "Pengembangan Bank Sampah RW 02",
        description:
          "Timbangan digital, mesin pencacah plastik ringan, dan rak pilah untuk Bank Sampah RW 02.",
        category: "LINGKUNGAN_BENCANA",
        locationTag: "RW 02",
        estBudget: 30_000_000,
        proposer: "Karang Taruna RW 02",
        qvTotalVotes: 25,
        qvVoterCount: 10,
      },
      {
        code: "USL-2026-010",
        title: "Rehab MCK Umum Dusun II",
        description: "Perbaikan instalasi septik, keramik, dan air bersih MCK umum warga Dusun II.",
        category: "INFRASTRUKTUR",
        locationTag: "DUSUN II",
        estBudget: 60_000_000,
        proposer: "Musdus II",
        qvTotalVotes: 21,
        qvVoterCount: 9,
      },
    ],
    itemsV2: [
      {
        sourceRow: 1,
        refCode: null,
        title: "Normalisasi Saluran Drainase RW 03",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "INFRASTRUKTUR",
        locationTag: "RW 03",
        finalBudget: 185_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 2,
        refCode: null,
        title: "Pembangunan Paving Jalan Usaha Tani Dusun II",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "INFRASTRUKTUR",
        locationTag: "DUSUN II",
        finalBudget: 125_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 3,
        refCode: null,
        title: "Pengadaan Lampu PJU Solar Cell RW 05",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "INFRASTRUKTUR",
        locationTag: "RW 05",
        finalBudget: 90_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 4,
        refCode: null,
        title: "Pelatihan Pengolahan Pangan bagi Pelaku UMKM",
        rawBidang: "Pemberdayaan Masyarakat",
        category: "EKONOMI",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 40_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 5,
        refCode: null,
        title: "Pembangunan Sarana Air Bersih Perpipaan RW 01",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "INFRASTRUKTUR",
        locationTag: "RW 01",
        finalBudget: 160_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 6,
        refCode: null,
        title: "Pengadaan APE untuk PAUD Desa",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "PENDIDIKAN",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 38_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 7,
        refCode: null,
        title: "Operasional Bank Sampah RW 02",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "LINGKUNGAN_BENCANA",
        locationTag: "RW 02",
        finalBudget: 28_000_000,
        kind: "USULAN",
        fundingSource: "PADes",
      },
      {
        sourceRow: 8,
        refCode: null,
        title: "Rehabilitasi MCK Umum Dusun II",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "INFRASTRUKTUR",
        locationTag: "DUSUN II",
        finalBudget: 62_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 9,
        refCode: null,
        title: "Pengadaan Gapura & Papan Nama Kantor Desa",
        rawBidang: "Penyelenggaraan Pemerintahan Desa",
        category: "PEMERINTAHAN",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 210_000_000,
        kind: "USULAN",
        fundingSource: "ADD",
      },
      {
        sourceRow: 10,
        refCode: null,
        title: "Festival & Seremonial HUT Desa",
        rawBidang: "Pembinaan Kemasyarakatan",
        category: "SOSIAL_BUDAYA",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 170_000_000,
        kind: "USULAN",
        fundingSource: "PADes",
      },
      {
        sourceRow: 11,
        refCode: null,
        title: "Penghasilan Tetap & Tunjangan Perangkat Desa",
        rawBidang: "Penyelenggaraan Pemerintahan Desa",
        category: "PEMERINTAHAN",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 420_000_000,
        kind: "RUTIN",
        fundingSource: "ADD",
      },
      {
        sourceRow: 12,
        refCode: null,
        title: "BLT Dana Desa",
        rawBidang: "Penanggulangan Bencana Darurat dan Mendesak",
        category: "SOSIAL_BUDAYA",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 180_000_000,
        kind: "WAJIB",
        fundingSource: "DD",
      },
      {
        sourceRow: 13,
        refCode: null,
        title: "Ketahanan Pangan Desa",
        rawBidang: "Pemberdayaan Masyarakat",
        category: "EKONOMI",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 160_000_000,
        kind: "WAJIB",
        fundingSource: "DD",
      },
    ],
  },
  {
    slug: "tembalang-2026",
    badge: "Contoh Anggaran Tertib",
    headline: "Anggaran Kelurahan Tembalang 2026",
    summary:
      "Contoh kelurahan yang tertib: hampir semua usulan warga masuk ke anggaran akhir sesuai musyawarah, tanpa tambahan kegiatan mendadak.",
    region: {
      ...CASE_REGIONS["tembalang-2026"],
      ceilingBudget: 1_500_000_000,
    },
    year: 2026,
    publicStage: "PUBLISHED",
    simulatedBallotCount: 112,
    proposalsV1: [
      {
        code: "USL-2026-001",
        title: "Perbaikan Saluran Drainase Jalan Banjarsari RW 02",
        description: "Peningkatan kapasitas box culvert drainase lingkungan RW 02.",
        category: "INFRASTRUKTUR",
        locationTag: "RW 02",
        estBudget: 190_000_000,
        proposer: "Rembug Warga RW 02",
        qvTotalVotes: 88,
        qvVoterCount: 31,
      },
      {
        code: "USL-2026-002",
        title: "Pos Gizi dan Pemeriksaan Stunting Balita RW 04",
        description: "Pengadaan antropometri kit dan edukasi gizi rutin balita RW 04.",
        category: "KESEHATAN",
        locationTag: "RW 04",
        estBudget: 75_000_000,
        proposer: "Posyandu RW 04",
        qvTotalVotes: 79,
        qvVoterCount: 27,
      },
      {
        code: "USL-2026-003",
        title: "Penerangan Jalan Umum LED Hemat Energi RW 06",
        description: "Pemasangan 22 titik lampu PJU LED di gang permukiman RW 06.",
        category: "INFRASTRUKTUR",
        locationTag: "RW 06",
        estBudget: 110_000_000,
        proposer: "Rembug Warga RW 06",
        qvTotalVotes: 72,
        qvVoterCount: 25,
      },
      {
        code: "USL-2026-004",
        title: "Pavingisasi Gang Pendidikan RW 01",
        description: "Perbaikan paving akses menuju SDN Tembalang di wilayah RW 01.",
        category: "INFRASTRUKTUR",
        locationTag: "RW 01",
        estBudget: 130_000_000,
        proposer: "Rembug Warga RW 01",
        qvTotalVotes: 65,
        qvVoterCount: 22,
      },
      {
        code: "USL-2026-005",
        title: "Rumah Kompos dan Bank Sampah Terpadu RW 05",
        description: "Pembangunan rumah pilah sampah organik dan komposter aerob RW 05.",
        category: "LINGKUNGAN_BENCANA",
        locationTag: "RW 05",
        estBudget: 85_000_000,
        proposer: "KSM Lingkungan RW 05",
        qvTotalVotes: 54,
        qvVoterCount: 19,
      },
      {
        code: "USL-2026-006",
        title: "Pelatihan Pembukuan Digital UMKM Kuliner",
        description: "Pendampingan pencatatan keuangan dan QRIS bagi pelaku usaha mikro.",
        category: "EKONOMI",
        locationTag: "SELURUH WILAYAH",
        estBudget: 45_000_000,
        proposer: "Forum UMKM Kelurahan",
        qvTotalVotes: 46,
        qvVoterCount: 17,
      },
      {
        code: "USL-2026-007",
        title: "Pojok Baca dan Koleksi Buku Anak Balai Kelurahan",
        description: "Penambahan rak buku bacaan literasi sains anak dan meja baca.",
        category: "PENDIDIKAN",
        locationTag: "SELURUH WILAYAH",
        estBudget: 35_000_000,
        proposer: "Forum Anak Kelurahan",
        qvTotalVotes: 38,
        qvVoterCount: 14,
      },
      {
        code: "USL-2026-008",
        title: "Pengadaan Tandon Air Darurat Kebakaran RW 03",
        description: "Instalasi hidran lingkungan dan tandon air darurat di permukiman padat RW 03.",
        category: "LINGKUNGAN_BENCANA",
        locationTag: "RW 03",
        estBudget: 90_000_000,
        proposer: "Rembug Warga RW 03",
        qvTotalVotes: 31,
        qvVoterCount: 12,
      },
      {
        code: "USL-2026-009",
        title: "Rehab Lapangan Voli Pemuda RW 07",
        description: "Pengecatan lantai lapangan voli dan perbaikan jaring pengaman RW 07.",
        category: "SOSIAL_BUDAYA",
        locationTag: "RW 07",
        estBudget: 50_000_000,
        proposer: "Karang Taruna RW 07",
        qvTotalVotes: 24,
        qvVoterCount: 10,
      },
      {
        code: "USL-2026-010",
        title: "Pelebaran Jembatan Sungai Kecil Jalan Raya Provinsi",
        description: "Usulan pelebaran jembatan lintas kecamatan pada ruas jalan kewenangan kota.",
        category: "INFRASTRUKTUR",
        locationTag: "RW 08",
        estBudget: 320_000_000,
        proposer: "Rembug Warga RW 08",
        qvTotalVotes: 19,
        qvVoterCount: 8,
        sampleReason: {
          tag: "KEWENANGAN_KABUPATEN",
          note: "Jembatan ini di ruas jalan kewenangan kota, bukan kelurahan. Usulan diteruskan ke Musrenbang tingkat kota.",
        },
      },
    ],
    itemsV2: [
      {
        sourceRow: 1,
        refCode: "USL-2026-001",
        title: "Peningkatan Saluran Drainase Jl. Banjarsari RW 02",
        rawBidang: "INFRASTRUKTUR",
        category: "INFRASTRUKTUR",
        locationTag: "RW 02",
        finalBudget: 195_000_000,
        kind: "USULAN",
        fundingSource: "APBD",
      },
      {
        sourceRow: 2,
        refCode: "USL-2026-002",
        title: "Penyelenggaraan Pos Gizi & Pencegahan Stunting RW 04",
        rawBidang: "KESEHATAN",
        category: "KESEHATAN",
        locationTag: "RW 04",
        finalBudget: 75_000_000,
        kind: "USULAN",
        fundingSource: "APBD",
      },
      {
        sourceRow: 3,
        refCode: "USL-2026-003",
        title: "Pengadaan PJU LED Lingkungan Permukiman RW 06",
        rawBidang: "INFRASTRUKTUR",
        category: "INFRASTRUKTUR",
        locationTag: "RW 06",
        finalBudget: 108_000_000,
        kind: "USULAN",
        fundingSource: "APBD",
      },
      {
        sourceRow: 4,
        refCode: "USL-2026-004",
        title: "Pemeliharaan Paving Gang Pendidikan RW 01",
        rawBidang: "INFRASTRUKTUR",
        category: "INFRASTRUKTUR",
        locationTag: "RW 01",
        finalBudget: 128_000_000,
        kind: "USULAN",
        fundingSource: "APBD",
      },
      {
        sourceRow: 5,
        refCode: "USL-2026-005",
        title: "Fasilitasi Rumah Kompos & Bank Sampah RW 05",
        rawBidang: "LINGKUNGAN_BENCANA",
        category: "LINGKUNGAN_BENCANA",
        locationTag: "RW 05",
        finalBudget: 82_000_000,
        kind: "USULAN",
        fundingSource: "APBD",
      },
      {
        sourceRow: 6,
        refCode: "USL-2026-006",
        title: "Bimtek Pembukuan Digital Pelaku UMKM Kuliner",
        rawBidang: "EKONOMI",
        category: "EKONOMI",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 45_000_000,
        kind: "USULAN",
        fundingSource: "APBD",
      },
      {
        sourceRow: 7,
        refCode: "USL-2026-007",
        title: "Pengembangan Pojok Baca Anak Balai Kelurahan",
        rawBidang: "PENDIDIKAN",
        category: "PENDIDIKAN",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 36_000_000,
        kind: "USULAN",
        fundingSource: "APBD",
      },
      {
        sourceRow: 8,
        refCode: "USL-2026-008",
        title: "Sarana Tandon Air Tanggap Kebakaran RW 03",
        rawBidang: "LINGKUNGAN_BENCANA",
        category: "LINGKUNGAN_BENCANA",
        locationTag: "RW 03",
        finalBudget: 88_000_000,
        kind: "USULAN",
        fundingSource: "APBD",
      },
      {
        sourceRow: 9,
        refCode: "USL-2026-009",
        title: "Rehabilitasi Lapangan Voli Pemuda RW 07",
        rawBidang: "SOSIAL_BUDAYA",
        category: "SOSIAL_BUDAYA",
        locationTag: "RW 07",
        finalBudget: 48_000_000,
        kind: "USULAN",
        fundingSource: "APBD",
      },
      {
        sourceRow: 10,
        refCode: null,
        title: "Operasional Pelayanan Administrasi Kelurahan",
        rawBidang: "PEMERINTAHAN",
        category: "PEMERINTAHAN",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 350_000_000,
        kind: "RUTIN",
        fundingSource: "APBD",
      },
    ],
  },
  {
    slug: "wanasari-2026",
    badge: "Contoh Nama Kegiatan Berbeda",
    headline: "Anggaran Desa Wanasari 2026",
    summary:
      "Nama kegiatan di anggaran ditulis berbeda oleh kantor desa dan ada kegiatan serupa di RW berbeda (RW 02 vs RW 06), sehingga perlu dicek bersama BPD.",
    region: {
      ...CASE_REGIONS["wanasari-2026"],
      ceilingBudget: 1_650_000_000,
    },
    year: 2026,
    publicStage: "DIFFED",
    simulatedBallotCount: 126,
    proposalsV1: [
      {
        code: "USL-2026-001",
        title: "Sumur Bor Air Bersih RW 01",
        description: "Penyediaan sumber air bersih warga RW 01.",
        category: "INFRASTRUKTUR",
        locationTag: "RW 01",
        estBudget: 145_000_000,
        proposer: "Musyawarah RW 01",
        qvTotalVotes: 90,
        qvVoterCount: 30,
      },
      {
        code: "USL-2026-002",
        title: "Pos Gizi Pencegahan Stunting Balita Dusun I",
        description: "Layanan pemantauan gizi balita rutin di Dusun I.",
        category: "KESEHATAN",
        locationTag: "DUSUN I",
        estBudget: 65_000_000,
        proposer: "Musdus I",
        qvTotalVotes: 82,
        qvVoterCount: 28,
      },
      {
        code: "USL-2026-003",
        title: "Perbaikan Drainase Lingkungan RW 02",
        description: "Perbaikan drainase jalan lingkungan RW 02 (jebakan lokasi terhadap RW 06).",
        category: "INFRASTRUKTUR",
        locationTag: "RW 02",
        estBudget: 135_000_000,
        proposer: "Musyawarah RW 02",
        qvTotalVotes: 77,
        qvVoterCount: 25,
      },
      {
        code: "USL-2026-004",
        title: "Jembatan Bambu Penghubung Sawah Dusun III",
        description: "Penggantian jembatan penyeberangan petani di Dusun III.",
        category: "INFRASTRUKTUR",
        locationTag: "DUSUN III",
        estBudget: 175_000_000,
        proposer: "Musdus III",
        qvTotalVotes: 68,
        qvVoterCount: 23,
      },
      {
        code: "USL-2026-005",
        title: "Pelatihan Pemasaran Digital Produk UMKM",
        description: "Pelatihan penjualan daring bagi pengrajin dan UMKM desa.",
        category: "EKONOMI",
        locationTag: "SELURUH WILAYAH",
        estBudget: 42_000_000,
        proposer: "Forum UMKM Wanasari",
        qvTotalVotes: 55,
        qvVoterCount: 19,
      },
      {
        code: "USL-2026-006",
        title: "Rabat Beton Lorong Makam Leluhur Dusun IV",
        description: "Pengerasan jalan menuju pemakaman warga Dusun IV (kandidat pasangan manual).",
        category: "INFRASTRUKTUR",
        locationTag: "DUSUN IV",
        estBudget: 90_000_000,
        proposer: "Musdus IV",
        qvTotalVotes: 47,
        qvVoterCount: 16,
      },
      {
        code: "USL-2026-007",
        title: "Pembangunan Talud Tebing Jalan Dusun II",
        description: "Talud pengaman jalan lereng Dusun II.",
        category: "LINGKUNGAN_BENCANA",
        locationTag: "DUSUN II",
        estBudget: 160_000_000,
        proposer: "Musdus II",
        qvTotalVotes: 39,
        qvVoterCount: 14,
      },
      {
        code: "USL-2026-008",
        title: "Bantuan Alat Permainan Edukatif PAUD",
        description: "Alat permainan edukatif PAUD desa.",
        category: "PENDIDIKAN",
        locationTag: "SELURUH WILAYAH",
        estBudget: 32_000_000,
        proposer: "Komite PAUD",
        qvTotalVotes: 29,
        qvVoterCount: 11,
      },
    ],
    itemsV2: [
      {
        sourceRow: 1,
        refCode: null,
        title: "Pembangunan Sarana Air Bersih Perpipaan RW 01",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "INFRASTRUKTUR",
        locationTag: "RW 01",
        finalBudget: 150_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 2,
        refCode: null,
        title: "Pemberian Makanan Tambahan Balita Stunting Dusun I",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "KESEHATAN",
        locationTag: "DUSUN I",
        finalBudget: 62_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 3,
        refCode: null,
        title: "Normalisasi Saluran Drainase Lingkungan RW 06",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "INFRASTRUKTUR",
        locationTag: "RW 06",
        finalBudget: 140_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 4,
        refCode: null,
        title: "Pembangunan Jembatan Beton Jalan Pertanian Dusun III",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "INFRASTRUKTUR",
        locationTag: "DUSUN III",
        finalBudget: 170_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 5,
        refCode: null,
        title: "Bimtek Katalog Online Kerajinan UMKM Desa",
        rawBidang: "Pemberdayaan Masyarakat",
        category: "EKONOMI",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 40_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 6,
        refCode: null,
        title: "Perkerasan Akses TPU Wilayah Dusun IV",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "INFRASTRUKTUR",
        locationTag: "DUSUN IV",
        finalBudget: 88_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 7,
        refCode: null,
        title: "Pembangunan Bronjong Tebing Jalan Dusun II",
        rawBidang: "Penanggulangan Bencana Darurat dan Mendesak",
        category: "LINGKUNGAN_BENCANA",
        locationTag: "DUSUN II",
        finalBudget: 158_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 8,
        refCode: null,
        title: "Pengadaan APE untuk PAUD Desa",
        rawBidang: "Pelaksanaan Pembangunan Desa",
        category: "PENDIDIKAN",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 34_000_000,
        kind: "USULAN",
        fundingSource: "DD",
      },
      {
        sourceRow: 9,
        refCode: null,
        title: "Penghasilan Tetap & Tunjangan Perangkat Desa",
        rawBidang: "Penyelenggaraan Pemerintahan Desa",
        category: "PEMERINTAHAN",
        locationTag: "SELURUH WILAYAH",
        finalBudget: 390_000_000,
        kind: "RUTIN",
        fundingSource: "ADD",
      },
    ],
  },
];

export function getCaseStudyBySlug(slug: string): CaseStudyDefinition | undefined {
  return CASE_STUDIES.find((c) => c.slug === slug);
}

/**
 * Menghasilkan isi file CSV Commit V2 sesuai format Bagian 13.2 untuk studi kasus tertentu.
 */
export function buildCaseStudyV2Csv(caseStudy: CaseStudyDefinition): string {
  const header = "kode_usulan,nama_kegiatan,bidang,lokasi,pagu,jenis,sumber_dana";
  const lines = caseStudy.itemsV2.map((item) => {
    const loc = item.locationTag === "SELURUH WILAYAH" ? "" : item.locationTag;
    const cols = [
      item.refCode ?? "",
      item.title.includes(",") ? `"${item.title}"` : item.title,
      item.rawBidang,
      loc,
      String(item.finalBudget),
      item.kind,
      item.fundingSource,
    ];
    return cols.join(",");
  });
  return [header, ...lines].join("\n");
}
