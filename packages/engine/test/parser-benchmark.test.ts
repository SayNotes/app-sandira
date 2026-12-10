import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import type { BudgetItemV2Input, ProposalV1Input } from "@sandira/shared";
import {
  computePolicyDiff,
  evaluateImportedTable,
  parseCsvToRawTable,
  parseRupiahValue,
  parseXlsxToRawTable,
  sanitizeCsvCell,
  serializeSafeCsv,
} from "../src";

describe("Parser CSV/Excel Commit V2 & Benchmark Kinerja 500x500", () => {
  it("mengurai berbagai format Rupiah Indonesia dan menolak singkatan atau nilai negatif", () => {
    expect(parseRupiahValue("Rp1.250.000,00")).toEqual({ ok: true, value: 1_250_000 });
    expect(parseRupiahValue("Rp 185.000.000,-")).toEqual({ ok: true, value: 185_000_000 });
    expect(parseRupiahValue(125_000_000)).toEqual({ ok: true, value: 125_000_000 });

    const invalidShort = parseRupiahValue("Rp 85 jt");
    expect(invalidShort.ok).toBe(false);

    const negative = parseRupiahValue("-500000");
    expect(negative.ok).toBe(false);
  });

  it("mendeteksi delimiter titik-koma (;), melewati baris total, dan melaporkan galat per baris", () => {
    const csvSemicolon = [
      "No;Nama Kegiatan;Bidang;Lokasi;Pagu (Rp);Jenis",
      "1;Normalisasi Saluran Drainase RW 03;Pelaksanaan Pembangunan Desa;RW 03;Rp185.000.000,00;USULAN",
      "2;Pembangunan Paving Jalan Usaha Tani Dusun II;Pelaksanaan Pembangunan Desa;Dusun 2;125.000.000;USULAN",
      ";;;;;",
      ";JUMLAH TOTAL;;;310.000.000;",
      "3;Kegiatan Bermasalah;Pelaksanaan Pembangunan Desa;RW 01;Rp 85 jt;USULAN",
    ].join("\n");

    const raw = parseCsvToRawTable(csvSemicolon);
    const evaluated = evaluateImportedTable(raw);

    expect(evaluated.detectedMapping.title).toBe("Nama Kegiatan");
    expect(evaluated.detectedMapping.budget).toBe("Pagu (Rp)");
    expect(evaluated.items).toHaveLength(2);
    expect(evaluated.items[0]?.finalBudget).toBe(185_000_000);
    expect(evaluated.items[1]?.locationTag).toBe("DUSUN II");
    expect(evaluated.skippedRows).toHaveLength(2); // baris kosong + baris JUMLAH TOTAL
    expect(evaluated.errors).toHaveLength(1);
    expect(evaluated.errors[0]?.row).toBe(6);
  });

  it("membaca berkas Excel (.xlsx) dengan pemetaan kolom otomatis", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("APBDes 2026");
    ws.addRow(["kode_usulan", "nama_kegiatan", "bidang", "lokasi", "pagu", "jenis"]);
    ws.addRow([
      "USL-2026-001",
      "Normalisasi Saluran Drainase RW 03",
      "Pelaksanaan Pembangunan Desa",
      "RW 03",
      185_000_000,
      "USULAN",
    ]);
    ws.addRow([
      "",
      "BLT Dana Desa",
      "Penanggulangan Bencana Darurat dan Mendesak",
      "",
      180_000_000,
      "WAJIB",
    ]);

    const buffer = await wb.xlsx.writeBuffer();
    const rawTable = await parseXlsxToRawTable(buffer);
    const result = evaluateImportedTable(rawTable);

    expect(result.errors).toHaveLength(0);
    expect(result.items).toHaveLength(2);
    expect(result.items[0]?.refCode).toBe("USL-2026-001");
    expect(result.items[1]?.kind).toBe("WAJIB");
    expect(result.items[1]?.category).toBe("SOSIAL_BUDAYA");
  });

  it("menetralkan formula injection pada ekspor CSV", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(sanitizeCsvCell(-125_000_000)).toBe("-125000000");

    const csv = serializeSafeCsv(["Judul", "Delta"], [["=HYPERLINK(\"http://evil\")", -50_000_000]]);
    expect(csv).toContain("'=HYPERLINK");
  });

  it("menyelesaikan perbandingan 500 baris V1 x 500 baris V2 dalam <= 1.000 ms (NFR-03)", () => {
    const categories = [
      "INFRASTRUKTUR",
      "KESEHATAN",
      "PENDIDIKAN",
      "EKONOMI",
      "SOSIAL_BUDAYA",
      "LINGKUNGAN_BENCANA",
    ] as const;

    const v1List: ProposalV1Input[] = Array.from({ length: 500 }, (_, i) => ({
      id: `v1-${i}`,
      code: `USL-2026-${String(i + 1).padStart(3, "0")}`,
      title: `Pembangunan Jalan Paving dan Saluran Drainase Lingkungan Sektor ${i} RW ${(i % 15) + 1}`,
      category: categories[i % categories.length]!,
      locationTag: `RW ${String((i % 15) + 1).padStart(2, "0")}`,
      estBudget: 50_000_000 + (i % 10) * 10_000_000,
      qvTotalVotes: 500 - i,
      qvVoterCount: 25,
      rankOrder: i + 1,
    }));

    const v2List: BudgetItemV2Input[] = Array.from({ length: 500 }, (_, i) => ({
      id: `v2-${i}`,
      sourceRow: i + 1,
      title:
        i < 420
          ? `Normalisasi Drainase serta Pavingisasi Jalan Sektor ${i} RW ${(i % 15) + 1}`
          : `Pengadaan Perlengkapan Kantor Tambahan Paket ${i}`,
      category: i < 420 ? categories[i % categories.length]! : "PEMERINTAHAN",
      locationTag:
        i < 420 ? `RW ${String((i % 15) + 1).padStart(2, "0")}` : "SELURUH WILAYAH",
      finalBudget: 52_000_000 + (i % 10) * 10_000_000,
      kind: i >= 480 ? "RUTIN" : "USULAN",
    }));

    const start = performance.now();
    const diff = computePolicyDiff(v1List, v2List);
    const elapsedMs = performance.now() - start;

    expect(diff.length).toBeGreaterThanOrEqual(500);
    expect(elapsedMs).toBeLessThan(1000);
  });
});
