import { NextResponse } from "next/server";
import {
  evaluateImportedTable,
  parseCsvToRawTable,
  parseXlsxToRawTable,
  sha256Hex,
} from "@sandira/engine";
import { MAX_IMPORT_BYTES, PREVIEW_ROW_LIMIT, SandiraError, type ColumnMapping } from "@sandira/shared";

export const runtime = "nodejs";

/**
 * Pratinjau impor Commit V2 (SKPL-F-10): membaca CSV/XLSX di server, menebak pemetaan kolom,
 * dan mengembalikan baris + galat per sel. Belum menyimpan apa pun.
 */
export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Berkas belum dipilih." }, { status: 400 });
    }
    if (file.size > MAX_IMPORT_BYTES) {
      throw new SandiraError("IMPORT_TOO_LARGE");
    }
    const name = file.name.toLowerCase();
    const bytes = new Uint8Array(await file.arrayBuffer());

    let table;
    if (name.endsWith(".csv")) {
      table = parseCsvToRawTable(bytes);
    } else if (name.endsWith(".xlsx")) {
      table = await parseXlsxToRawTable(bytes);
    } else {
      throw new SandiraError("IMPORT_FILE_INVALID");
    }

    // Pemetaan dari pengguna: nama kolom yang ada di berkas, atau null untuk "tidak dipakai".
    let mapping: Partial<ColumnMapping> | undefined;
    const rawMapping = form.get("mapping");
    if (typeof rawMapping === "string" && rawMapping.trim()) {
      const parsed = JSON.parse(rawMapping) as Record<string, unknown>;
      const fields: Array<keyof ColumnMapping> = ["title", "budget", "refCode", "category", "location", "kind", "fundingSource"];
      const out: Record<string, string | null> = {};
      for (const key of fields) {
        const value = parsed[key];
        if (value === null) out[key] = null;
        else if (typeof value === "string" && table.headers.includes(value)) out[key] = value;
      }
      mapping = out as Partial<ColumnMapping>;
    }

    const result = evaluateImportedTable(table, mapping);
    const totalRows = table.rows.filter((r) => Object.values(r.cells).some((v) => v.trim() !== "")).length;
    return NextResponse.json({
      fileName: file.name,
      fileSha256: sha256Hex(bytes),
      headers: result.headers,
      detectedMapping: result.detectedMapping,
      effectiveMapping: result.effectiveMapping,
      totalRows,
      items: result.items,
      previewLimit: PREVIEW_ROW_LIMIT,
      skippedRows: result.skippedRows,
      errors: result.errors,
      warnings: result.warnings,
      sampleRows: table.rows.slice(0, PREVIEW_ROW_LIMIT),
    });
  } catch (err) {
    if (err instanceof SandiraError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Berkas tidak bisa dibaca. Pastikan formatnya CSV atau XLSX yang valid." }, { status: 400 });
  }
}
