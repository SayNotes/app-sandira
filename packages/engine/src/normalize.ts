import { CATEGORIES, type Category } from "@sandira/shared";

const ABBREVIATION_MAP: Readonly<Record<string, readonly string[]>> = {
  jl: ["jalan"],
  jln: ["jalan"],
  pju: ["penerangan", "jalan", "umum"],
  ape: ["alat", "permainan", "edukatif"],
};

const SYNONYM_MAP: Readonly<Record<string, string>> = {
  saluran: "drainase",
  selokan: "drainase",
  got: "drainase",
  pavingisasi: "paving",
  konblok: "paving",
  rehab: "perbaikan",
  rehabilitasi: "perbaikan",
  renovasi: "perbaikan",
  normalisasi: "perbaikan",
  pemeliharaan: "perbaikan",
  peningkatan: "perbaikan",
  lampu: "penerangan",
  surya: "solar",
  talut: "talud",
  tanggul: "talud",
  bronjong: "talud",
  bimtek: "pelatihan",
  pengolahan: "olahan",
};

const STOPWORDS = new Set<string>([
  // Stopword birokratis sesuai Bagian 11.2
  "kegiatan",
  "pelaksanaan",
  "pengadaan",
  "pembangunan",
  "pengembangan",
  "penyelenggaraan",
  "program",
  "paket",
  "belanja",
  "operasional",
  "sarana",
  "prasarana",
  "lanjutan",
  "desa",
  "kelurahan",
  "tahun",
  "umum",
  "usaha",
  "tenaga",
  "pelaku",
  // Kata sambung
  "dan",
  "di",
  "ke",
  "dari",
  "untuk",
  "bagi",
  "yang",
]);

const ROMAN_VALUES: Readonly<Record<string, number>> = {
  i: 1,
  v: 5,
  x: 10,
  l: 50,
  c: 100,
};

export function intToRoman(num: number): string {
  if (!Number.isInteger(num) || num <= 0 || num >= 400) {
    return String(num);
  }
  const table: ReadonlyArray<readonly [number, string]> = [
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let n = num;
  let result = "";
  for (const [val, sym] of table) {
    while (n >= val) {
      result += sym;
      n -= val;
    }
  }
  return result;
}

export function romanToInt(roman: string): number | null {
  const clean = roman.trim().toLowerCase();
  if (!/^[ivxlc]+$/.test(clean)) {
    return null;
  }
  let total = 0;
  for (let i = 0; i < clean.length; i++) {
    const curr = ROMAN_VALUES[clean[i] ?? ""] ?? 0;
    const next = ROMAN_VALUES[clean[i + 1] ?? ""] ?? 0;
    if (curr < next) {
      total -= curr;
    } else {
      total += curr;
    }
  }
  return total > 0 ? total : null;
}

function stripDiacriticsAndPunctuation(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const RW_REGEX = /\b(?:rukun\s+warga|rw)\s*(?:0*(\d{1,3})\b|([ivxlc]+)\b)/i;
const DUSUN_REGEX = /\b(?:dusun|dsn)\s*(?:0*(\d{1,2})\b|([ivxlc]+)\b)/i;

const STRIP_LOCATION_FROM_TITLE_REGEX =
  /\b(?:(?:rukun\s+warga|rw)\s*(?:0*\d{1,3}|[ivxlc]+)|(?:dusun|dsn)\s*(?:0*\d{1,2}|[ivxlc]+))\b/gi;

/**
 * Mengekstrak lokasi terstruktur (RW NN atau DUSUN <ROMAWI>) dari teks apabila ditemukan.
 */
export function extractLocationFromText(text: string): string | null {
  const cleaned = stripDiacriticsAndPunctuation(text);
  if (!cleaned) return null;

  const rwMatch = RW_REGEX.exec(cleaned);
  if (rwMatch) {
    const num = rwMatch[1] ? Number.parseInt(rwMatch[1], 10) : romanToInt(rwMatch[2] ?? "");
    if (num && num > 0) {
      return `RW ${String(num).padStart(2, "0")}`;
    }
  }

  const dusunMatch = DUSUN_REGEX.exec(cleaned);
  if (dusunMatch) {
    const num = dusunMatch[1]
      ? Number.parseInt(dusunMatch[1], 10)
      : romanToInt(dusunMatch[2] ?? "");
    if (num && num > 0) {
      return `DUSUN ${intToRoman(num)}`;
    }
  }

  return null;
}

/**
 * Normalisasi lokasi sesuai Bagian 11.2:
 * - RW 3, rw03, Rukun Warga 03 -> "RW 03"
 * - Dusun 2, Dusun II -> "DUSUN II"
 * - Selain itu (atau kosong, boleh fallback dari judul) -> "SELURUH WILAYAH"
 */
export function normalizeLocation(rawLocation?: string | null, fallbackTitle?: string): string {
  if (rawLocation && rawLocation.trim().length > 0) {
    const extracted = extractLocationFromText(rawLocation);
    if (extracted) {
      return extracted;
    }
  }

  if (fallbackTitle && fallbackTitle.trim().length > 0) {
    const fromTitle = extractLocationFromText(fallbackTitle);
    if (fromTitle) {
      return fromTitle;
    }
  }

  return "SELURUH WILAYAH";
}

/**
 * Normalisasi judul usulan / pos anggaran menjadi himpunan token unik terurut (Bagian 11.2).
 */
export function normalizeTitleTokens(title: string): string[] {
  const cleaned = stripDiacriticsAndPunctuation(title);
  if (!cleaned) return [];

  const withoutLocations = cleaned.replace(STRIP_LOCATION_FROM_TITLE_REGEX, " ").trim();
  if (!withoutLocations) return [];

  const rawWords = withoutLocations.split(/\s+/).filter(Boolean);

  // Ekspansi singkatan terlebih dahulu (mis. pju -> penerangan jalan umum)
  const expanded: string[] = [];
  for (const word of rawWords) {
    const expansion = ABBREVIATION_MAP[word];
    if (expansion) {
      expanded.push(...expansion);
    } else {
      expanded.push(word);
    }
  }

  // Kanonisasi sinonim & pembuangan stopword birokratis
  const canonicalTokens = new Set<string>();
  for (const token of expanded) {
    const canonical = SYNONYM_MAP[token] ?? token;
    if (!STOPWORDS.has(canonical) && canonical.length > 0) {
      canonicalTokens.add(canonical);
    }
  }

  return Array.from(canonicalTokens).sort();
}

const SISKEUDES_GENERAL_BIDANG_PATTERNS: ReadonlyArray<{
  pattern: RegExp;
  fallback: Category;
}> = [
  { pattern: /penyelenggaraan\s+pemerintahan/i, fallback: "PEMERINTAHAN" },
  { pattern: /pelaksanaan\s+pembangunan/i, fallback: "INFRASTRUKTUR" },
  { pattern: /pembinaan\s+kemasyarakatan/i, fallback: "SOSIAL_BUDAYA" },
  { pattern: /pemberdayaan\s+masyarakat/i, fallback: "EKONOMI" },
  { pattern: /penanggulangan\s+bencana/i, fallback: "LINGKUNGAN_BENCANA" },
];

const CATEGORY_KEYWORD_RULES: ReadonlyArray<{
  category: Category;
  keywords: readonly string[];
}> = [
  {
    category: "KESEHATAN",
    keywords: ["posyandu", "kesehatan", "stunting", "polindes", "puskesmas", "ibu hamil", "balita", "gizi", "ambulans"],
  },
  {
    category: "PENDIDIKAN",
    keywords: ["paud", "tk", "sekolah", "pendidikan", "ape", "permainan edukatif", "perpustakaan", "beasiswa", "madrasah"],
  },
  {
    category: "LINGKUNGAN_BENCANA",
    keywords: ["sampah", "bank sampah", "talud", "talut", "tanggul", "bronjong", "bencana", "lingkungan", "longsor", "banjir", "penghijauan"],
  },
  {
    category: "EKONOMI",
    keywords: ["umkm", "bumdes", "pertanian", "pangan", "olahan", "pengolahan", "ekonomi", "pasar", "irigasi tani", "ternak", "perikanan", "koperasi"],
  },
  {
    category: "SOSIAL_BUDAYA",
    keywords: ["seni", "budaya", "olahraga", "keagamaan", "blt", "festival", "seremonial", "hut", "karang taruna", "santunan", "sosial"],
  },
  {
    category: "PEMERINTAHAN",
    keywords: ["kantor", "perangkat", "administrasi", "gapura", "papan nama", "penghasilan tetap", "siltap", "tunjangan", "bpd", "musdes", "profil desa"],
  },
  {
    category: "INFRASTRUKTUR",
    keywords: ["jalan", "paving", "pavingisasi", "aspal", "rabat", "drainase", "saluran", "selokan", "got", "jembatan", "air bersih", "sumur", "perpipaan", "mck", "penerangan", "pju", "lampu"],
  },
];

/**
 * Menebak kategori Sandira dari teks (judul atau bidang) berbasis kata kunci Bagian 13.1.
 */
export function inferCategoryFromText(text: string): Category | null {
  const lower = stripDiacriticsAndPunctuation(text);
  if (!lower) return null;

  for (const rule of CATEGORY_KEYWORD_RULES) {
    for (const kw of rule.keywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`\\b${escaped}\\b`, "i").test(lower)) {
        return rule.category;
      }
    }
  }
  return null;
}

/**
 * Memetakan kolom bidang/kategori pada file impor V2 ke enum Category Sandira (Bagian 13.1).
 * Bila kolom bidang hanya berisi salah satu dari 5 bidang umum Siskeudes, kategori ditebak dari judul kegiatan terlebih dahulu.
 */
export function resolveImportedCategory(
  rawCategory: string | null | undefined,
  title: string,
): { category: Category; inferredFromTitle: boolean } {
  const trimmed = rawCategory?.trim() ?? "";

  if (trimmed.length > 0) {
    const upper = trimmed.toUpperCase().replace(/[\s/&+-]+/g, "_") as Category;
    if ((CATEGORIES as readonly string[]).includes(upper)) {
      return { category: upper, inferredFromTitle: false };
    }

    const siskeudesMatch = SISKEUDES_GENERAL_BIDANG_PATTERNS.find((b) => b.pattern.test(trimmed));
    if (siskeudesMatch) {
      const fromTitle = inferCategoryFromText(title);
      if (fromTitle) {
        return { category: fromTitle, inferredFromTitle: true };
      }
      return { category: siskeudesMatch.fallback, inferredFromTitle: true };
    }

    const fromCatText = inferCategoryFromText(trimmed);
    if (fromCatText) {
      return { category: fromCatText, inferredFromTitle: false };
    }
  }

  const fromTitle = inferCategoryFromText(title);
  return {
    category: fromTitle ?? "INFRASTRUKTUR",
    inferredFromTitle: true,
  };
}
