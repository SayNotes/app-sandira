import Papa from "papaparse";
import ExcelJS from "exceljs";
import {
  ITEM_KINDS,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
  PREVIEW_ROW_LIMIT,
  SandiraError,
  type Category,
  type ColumnMapping,
  type ImportRowError,
  type ImportRowWarning,
  type ItemKind,
} from "@sandira/shared";
import { normalizeLocation, resolveImportedCategory } from "./normalize";

export interface RawTableData {
  headers: string[];
  rows: Array<{
    sourceRow: number;
    cells: Record<string, string>;
  }>;
}

export interface ParsedBudgetV2Row {
  sourceRow: number;
  refCode: string | null;
  title: string;
  category: Category;
  categoryInferred: boolean;
  locationTag: string;
  finalBudget: number;
  kind: ItemKind;
  fundingSource: string | null;
  raw: Record<string, string>;
}

export interface ImportEvaluationResult {
  headers: string[];
  detectedMapping: Partial<ColumnMapping>;
  effectiveMapping: Partial<ColumnMapping>;
  items: ParsedBudgetV2Row[];
  previewRows: ParsedBudgetV2Row[];
  rowCount: number;
  skippedRows: Array<{ row: number; reason: string }>;
  errors: ImportRowError[];
  warnings: ImportRowWarning[];
}

const HEADER_SYNONYMS: Readonly<Record<keyof ColumnMapping, readonly string[]>> = {
  title: [
    "nama kegiatan",
    "uraian kegiatan",
    "uraian",
    "kegiatan",
    "nama program",
    "nama_kegiatan",
    "judul",
    "judul kegiatan",
  ],
  budget: [
    "pagu (rp)",
    "pagu",
    "anggaran",
    "jumlah (rp)",
    "jumlah",
    "nilai",
    "pagu_rp",
    "pagu anggaran",
    "nilai (rp)",
  ],
  refCode: ["kode usulan", "kode_usulan", "kode musrenbang", "ref", "ref_code", "kode"],
  category: ["bidang", "sub bidang", "sub_bidang", "kategori"],
  location: ["lokasi", "dusun", "rw", "wilayah"],
  kind: ["jenis", "sifat", "jenis kegiatan"],
  fundingSource: ["sumber dana", "sumber_dana", "dana"],
};

function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, " ");
}

/**
 * Mendeteksi pasangan kolom Sandira otomatis berdasarkan sinonim header (Bagian 13.1).
 */
export function detectColumnMapping(headers: readonly string[]): Partial<ColumnMapping> {
  const mapping: Partial<ColumnMapping> = {};
  const usedHeaders = new Set<string>();

  const normalizedHeaders = headers.map((h) => ({
    original: h,
    norm: normalizeHeaderKey(h),
  }));

  const fields: Array<keyof ColumnMapping> = [
    "refCode",
    "title",
    "budget",
    "category",
    "location",
    "kind",
    "fundingSource",
  ];

  // Lapis 1: cocok persis dengan daftar sinonim
  for (const field of fields) {
    const synonyms = HEADER_SYNONYMS[field];
    for (const syn of synonyms) {
      const found = normalizedHeaders.find(
        (h) => !usedHeaders.has(h.original) && h.norm === syn,
      );
      if (found) {
        mapping[field] = found.original;
        usedHeaders.add(found.original);
        break;
      }
    }
  }

  // Lapis 2: cocok substring bila belum terpetakan
  for (const field of fields) {
    if (mapping[field]) continue;
    const synonyms = HEADER_SYNONYMS[field];
    for (const syn of synonyms) {
      const found = normalizedHeaders.find(
        (h) => !usedHeaders.has(h.original) && h.norm.includes(syn),
      );
      if (found) {
        mapping[field] = found.original;
        usedHeaders.add(found.original);
        break;
      }
    }
  }

  return mapping;
}

/**
 * Mengurai nominal Rupiah dari sel CSV/Excel menjadi bilangan bulat rupiah >= 0 (Bagian 13.1).
 * Contoh valid: "185000000", "185.000.000", "Rp 1.250.000,00", "Rp125.000.000,-"
 * Contoh ditolak: "-50000", "Rp 85 jt", "abc"
 */
export function parseRupiahValue(
  raw: unknown,
): { ok: true; value: number } | { ok: false; message: string } {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      return { ok: false, message: "Nilai pagu bukan angka yang valid." };
    }
    if (raw < 0) {
      return { ok: false, message: "Nilai pagu tidak boleh negatif." };
    }
    return { ok: true, value: Math.round(raw) };
  }

  const original = String(raw ?? "").trim();
  if (!original) {
    return { ok: false, message: "Kolom pagu wajib diisi." };
  }

  if (/\b(jt|juta|miliar|milyar|rb|ribu)\b/i.test(original)) {
    return {
      ok: false,
      message: `Nilai “${original}” bukan angka. Tulis angka rupiah utuh tanpa singkatan (misal 85000000).`,
    };
  }

  // Deteksi negatif seperti -100000 atau (100.000)
  const withoutRp = original.replace(/^rp\.?\s*/i, "").trim();
  if (withoutRp.startsWith("-") || /^\(.*\)$/.test(withoutRp)) {
    return { ok: false, message: `Nilai “${original}” negatif. Pagu anggaran harus >= 0.` };
  }

  // Buang akhiran ",-" atau ",00" khas format Indonesia
  let cleaned = withoutRp.replace(/,-$/, "").trim();

  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(cleaned)) {
    // Format Indonesia: 1.250.000 atau 1.250.000,00
    const [intPart] = cleaned.split(",");
    cleaned = (intPart ?? "").replace(/\./g, "");
  } else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(cleaned)) {
    // Format internasional: 1,250,000 atau 1,250,000.00
    const [intPart] = cleaned.split(".");
    cleaned = (intPart ?? "").replace(/,/g, "");
  } else if (/^\d+(,\d{1,2})$/.test(cleaned)) {
    const [intPart] = cleaned.split(",");
    cleaned = intPart ?? "";
  } else if (/^\d+(\.\d{1,2})$/.test(cleaned)) {
    const [intPart] = cleaned.split(".");
    cleaned = intPart ?? "";
  } else {
    cleaned = cleaned.replace(/\s+/g, "");
  }

  if (!/^\d+$/.test(cleaned)) {
    return {
      ok: false,
      message: `Nilai “${original}” bukan angka rupiah yang valid. Tulis angka utuh seperti 125000000.`,
    };
  }

  const parsed = Number(cleaned);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return { ok: false, message: `Nilai “${original}” berada di luar batas nominal yang didukung.` };
  }

  return { ok: true, value: parsed };
}

function assertBufferWithinSize(byteLength: number): void {
  if (byteLength > MAX_IMPORT_BYTES) {
    throw new SandiraError(
      "IMPORT_TOO_LARGE",
      "Ukuran berkas melebihi batas maksimal 2 MB. Kurangi ukuran berkas atau bagi menjadi berkas yang lebih ringkas.",
      { byteLength, maxBytes: MAX_IMPORT_BYTES },
    );
  }
}

/**
 * Membaca berkas CSV (delimiter , atau ;) menjadi tabel mentah.
 */
export function parseCsvToRawTable(input: string | Uint8Array): RawTableData {
  const text =
    typeof input === "string"
      ? input.replace(/^\uFEFF/, "")
      : Buffer.from(input).toString("utf8").replace(/^\uFEFF/, "");

  assertBufferWithinSize(Buffer.byteLength(text, "utf8"));

  const parsed = Papa.parse<string[]>(text, {
    delimiter: "",
    delimitersToGuess: [",", ";", "\t"],
    skipEmptyLines: false,
  });

  if (!parsed.data || parsed.data.length === 0) {
    throw new SandiraError("IMPORT_FILE_INVALID", "Berkas CSV kosong atau tidak memiliki baris header.");
  }

  // Temukan baris pertama yang tidak kosong sebagai header
  let headerRowIdx = -1;
  let headers: string[] = [];

  for (let i = 0; i < parsed.data.length; i++) {
    const candidate = (parsed.data[i] ?? []).map((c) => String(c ?? "").trim());
    if (candidate.some((c) => c.length > 0)) {
      headerRowIdx = i;
      headers = candidate.map((h, colIdx) => (h.length > 0 ? h : `Kolom_${colIdx + 1}`));
      break;
    }
  }

  if (headerRowIdx === -1 || headers.length < 2) {
    throw new SandiraError(
      "IMPORT_FILE_INVALID",
      "Header kolom CSV tidak ditemukan. Pastikan berkas memiliki minimal kolom Nama Kegiatan dan Pagu.",
    );
  }

  const rows: RawTableData["rows"] = [];
  for (let i = headerRowIdx + 1; i < parsed.data.length; i++) {
    const rawCells = parsed.data[i] ?? [];
    const cells: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const h = headers[c]!;
      cells[h] = String(rawCells[c] ?? "").trim();
    }
    rows.push({
      sourceRow: i + 1, // Nomor baris 1-based sesuai file asli
      cells,
    });
  }

  return { headers, rows };
}

function stringifyExcelCellValue(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    return String(val).trim();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === "object") {
    if ("result" in val && val.result !== undefined && val.result !== null) {
      return String(val.result).trim();
    }
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((rt) => rt.text).join("").trim();
    }
    if ("text" in val && typeof val.text === "string") {
      return val.text.trim();
    }
  }
  return "";
}

/**
 * Membaca berkas Excel (.xlsx) menjadi tabel mentah.
 */
export async function parseXlsxToRawTable(
  buffer: Uint8Array | ArrayBuffer,
  sheetName?: string,
): Promise<RawTableData> {
  const nodeBuf =
    buffer instanceof ArrayBuffer ? Buffer.from(buffer) : Buffer.from(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  assertBufferWithinSize(nodeBuf.byteLength);

  const workbook = new ExcelJS.Workbook();
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await workbook.xlsx.load(nodeBuf as any);
  } catch {
    throw new SandiraError(
      "IMPORT_FILE_INVALID",
      "Berkas Excel (.xlsx) tidak dapat dibaca atau rusak. Pastikan berkas disimpan dalam format .xlsx.",
    );
  }

  const worksheet = sheetName ? workbook.getWorksheet(sheetName) : workbook.worksheets[0];
  if (!worksheet) {
    throw new SandiraError("IMPORT_FILE_INVALID", "Lembar kerja (sheet) Excel tidak ditemukan.");
  }

  let headerRowNumber = -1;
  let headers: string[] = [];

  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (headerRowNumber !== -1) return;
    const values: string[] = [];
    for (let col = 1; col <= row.cellCount; col++) {
      values.push(stringifyExcelCellValue(row.getCell(col).value));
    }
    if (values.some((v) => v.length > 0)) {
      headerRowNumber = rowNumber;
      headers = values.map((h, idx) => (h.length > 0 ? h : `Kolom_${idx + 1}`));
    }
  });

  if (headerRowNumber === -1 || headers.length < 2) {
    throw new SandiraError(
      "IMPORT_FILE_INVALID",
      "Header kolom pada berkas Excel tidak ditemukan. Pastikan baris pertama berisi nama kolom.",
    );
  }

  const rows: RawTableData["rows"] = [];
  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber <= headerRowNumber) return;
    const cells: Record<string, string> = {};
    for (let col = 1; col <= headers.length; col++) {
      const h = headers[col - 1]!;
      cells[h] = stringifyExcelCellValue(row.getCell(col).value);
    }
    rows.push({
      sourceRow: rowNumber,
      cells,
    });
  });

  return { headers, rows };
}

function isTotalOrSubtotalRow(
  title: string,
  allCells: Record<string, string>,
  budgetColumnName: string,
  titleColumnName: string,
  otherOptionalValues: ReadonlyArray<string | undefined>,
): boolean {
  const summaryRegex = /^(?:jumlah|total|subtotal|sub\s+total)\b/i;
  if (
    summaryRegex.test(title.trim()) &&
    otherOptionalValues.every((v) => !v || v.trim() === "" || v.trim() === "-" || v.trim() === "–")
  ) {
    return true;
  }

  // Kasus umum Excel: kata "JUMLAH" / "TOTAL" berada di kolom pertama (misal kolom No) dan kolom Nama Kegiatan kosong
  if (title.trim() === "") {
    const nonEmptyEntries = Object.entries(allCells).filter(([, val]) => val.trim().length > 0);
    const hasSummaryLabel = nonEmptyEntries.some(
      ([col, val]) => col !== budgetColumnName && col !== titleColumnName && summaryRegex.test(val.trim()),
    );
    if (hasSummaryLabel && nonEmptyEntries.length <= 2) {
      return true;
    }
  }

  return false;
}

/**
 * Mengevaluasi dan memvalidasi tabel mentah V2 menggunakan pemetaan kolom otomatis atau manual (Bagian 13.1 & 13.3).
 */
export function evaluateImportedTable(
  table: RawTableData,
  overrideMapping?: Partial<ColumnMapping>,
): ImportEvaluationResult {
  const detectedMapping = detectColumnMapping(table.headers);
  const effectiveMapping: Partial<ColumnMapping> = {
    ...detectedMapping,
    ...overrideMapping,
  };

  const errors: ImportRowError[] = [];
  const warnings: ImportRowWarning[] = [];
  const skippedRows: Array<{ row: number; reason: string }> = [];
  const items: ParsedBudgetV2Row[] = [];

  if (!effectiveMapping.title) {
    errors.push({
      row: 1,
      column: "title",
      message: "Kolom Nama Kegiatan belum terpetakan. Pilih kolom yang memuat uraian/nama kegiatan.",
    });
  }
  if (!effectiveMapping.budget) {
    errors.push({
      row: 1,
      column: "budget",
      message: "Kolom Pagu Anggaran belum terpetakan. Pilih kolom yang memuat nilai rupiah.",
    });
  }

  if (!effectiveMapping.title || !effectiveMapping.budget) {
    return {
      headers: table.headers,
      detectedMapping,
      effectiveMapping,
      items: [],
      previewRows: [],
      rowCount: 0,
      skippedRows,
      errors,
      warnings,
    };
  }

  const seenTitleLocation = new Map<string, number>();
  let activeRowCount = 0;

  for (const row of table.rows) {
    const allEmpty = Object.values(row.cells).every((val) => val.trim().length === 0);
    if (allEmpty) {
      skippedRows.push({ row: row.sourceRow, reason: "Baris kosong dilewati." });
      continue;
    }

    const rawTitle = (row.cells[effectiveMapping.title] ?? "").trim();
    const rawBudget = (row.cells[effectiveMapping.budget] ?? "").trim();
    const rawRefCode = effectiveMapping.refCode
      ? (row.cells[effectiveMapping.refCode] ?? "").trim()
      : "";
    const rawCategory = effectiveMapping.category
      ? (row.cells[effectiveMapping.category] ?? "").trim()
      : "";
    const rawLocation = effectiveMapping.location
      ? (row.cells[effectiveMapping.location] ?? "").trim()
      : "";
    const rawKind = effectiveMapping.kind ? (row.cells[effectiveMapping.kind] ?? "").trim() : "";
    const rawFunding = effectiveMapping.fundingSource
      ? (row.cells[effectiveMapping.fundingSource] ?? "").trim()
      : "";

    if (
      isTotalOrSubtotalRow(
        rawTitle,
        row.cells,
        effectiveMapping.budget,
        effectiveMapping.title,
        [rawRefCode, rawCategory, rawLocation, rawKind, rawFunding],
      )
    ) {
      skippedRows.push({
        row: row.sourceRow,
        reason: `Baris ringkasan (“${rawTitle || "TOTAL"}”) dilewati otomatis.`,
      });
      continue;
    }

    activeRowCount += 1;
    if (activeRowCount > MAX_IMPORT_ROWS) {
      throw new SandiraError(
        "IMPORT_TOO_LARGE",
        `Jumlah baris data melebihi batas maksimal ${MAX_IMPORT_ROWS} baris.`,
        { maxRows: MAX_IMPORT_ROWS },
      );
    }

    let rowHasError = false;

    if (rawTitle.length < 3 || rawTitle.length > 300) {
      errors.push({
        row: row.sourceRow,
        column: effectiveMapping.title,
        message:
          rawTitle.length === 0
            ? "Nama kegiatan kosong. Isi nama kegiatan atau hapus baris kosong."
            : "Nama kegiatan harus berusia antara 3 sampai 300 karakter.",
      });
      rowHasError = true;
    }

    const parsedBudget = parseRupiahValue(rawBudget);
    if (!parsedBudget.ok) {
      errors.push({
        row: row.sourceRow,
        column: effectiveMapping.budget,
        message: parsedBudget.message,
      });
      rowHasError = true;
    }

    let refCode: string | null = null;
    if (rawRefCode && rawRefCode !== "-" && rawRefCode !== "–") {
      const upperRef = rawRefCode.toUpperCase();
      if (!/^USL-\d{4}-\d{3}$/.test(upperRef)) {
        errors.push({
          row: row.sourceRow,
          column: effectiveMapping.refCode ?? "kode_usulan",
          message: `Kode usulan “${rawRefCode}” tidak sesuai pola USL-YYYY-NNN (misal USL-2026-001).`,
        });
        rowHasError = true;
      } else {
        refCode = upperRef;
      }
    }

    let kind: ItemKind = "USULAN";
    if (rawKind && rawKind !== "-" && rawKind !== "–") {
      const upperKind = rawKind.toUpperCase() as ItemKind;
      if ((ITEM_KINDS as readonly string[]).includes(upperKind)) {
        kind = upperKind;
      } else {
        errors.push({
          row: row.sourceRow,
          column: effectiveMapping.kind ?? "jenis",
          message: `Jenis pos “${rawKind}” tidak dikenali. Gunakan USULAN, RUTIN, atau WAJIB.`,
        });
        rowHasError = true;
      }
    }

    if (rowHasError || !parsedBudget.ok) {
      continue;
    }

    const resolvedCat = resolveImportedCategory(rawCategory, rawTitle);
    const locationTag = normalizeLocation(rawLocation, rawTitle);

    const dupKey = `${rawTitle.toLowerCase()}::${locationTag}`;
    const prevRow = seenTitleLocation.get(dupKey);
    if (prevRow !== undefined) {
      warnings.push({
        row: row.sourceRow,
        message: `Judul kegiatan dan lokasi sama persis dengan baris ${prevRow}. Pastikan bukan entri ganda.`,
      });
    } else {
      seenTitleLocation.set(dupKey, row.sourceRow);
    }

    items.push({
      sourceRow: row.sourceRow,
      refCode,
      title: rawTitle,
      category: resolvedCat.category,
      categoryInferred: resolvedCat.inferredFromTitle,
      locationTag,
      finalBudget: parsedBudget.value,
      kind,
      fundingSource: rawFunding && rawFunding !== "-" ? rawFunding : null,
      raw: row.cells,
    });
  }

  return {
    headers: table.headers,
    detectedMapping,
    effectiveMapping,
    items,
    previewRows: items.slice(0, PREVIEW_ROW_LIMIT),
    rowCount: items.length,
    skippedRows,
    errors,
    warnings,
  };
}

/**
 * Menetralkan sel CSV terhadap formula injection (=, +, -, @, tab, CR) sesuai Bagian 13.3.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function serializeSafeCsv(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
): string {
  const safeHeaders = headers.map((h) => sanitizeCsvCell(h));
  const safeRows = rows.map((r) => r.map((cell) => sanitizeCsvCell(cell)));
  return Papa.unparse({
    fields: safeHeaders,
    data: safeRows,
  });
}
