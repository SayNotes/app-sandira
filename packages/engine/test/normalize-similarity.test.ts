import { describe, expect, it } from "vitest";
import {
  normalizeLocation,
  normalizeTitleTokens,
  resolveImportedCategory,
} from "../src/normalize";
import { combinedTextSimilarity, diceBigram, diceToken } from "../src/similarity";

describe("Normalisasi Teks, Lokasi, Kategori & Similarity", () => {
  it("menormalisasi variasi RW dan Dusun menjadi format baku", () => {
    expect(normalizeLocation("rw3")).toBe("RW 03");
    expect(normalizeLocation("RW 03")).toBe("RW 03");
    expect(normalizeLocation("Rukun Warga 3")).toBe("RW 03");
    expect(normalizeLocation("Rukun Warga 03")).toBe("RW 03");
    expect(normalizeLocation("Dusun 2")).toBe("DUSUN II");
    expect(normalizeLocation("Dusun II")).toBe("DUSUN II");
    expect(normalizeLocation("", "Normalisasi Saluran Drainase RW 03")).toBe("RW 03");
    expect(normalizeLocation("-", "Pelatihan UMKM Olahan Pangan")).toBe("SELURUH WILAYAH");
  });

  it("mengekspansi singkatan, memetakan sinonim, dan membuang stopword birokratis", () => {
    expect(normalizeTitleTokens("Perbaikan Drainase RW 03")).toEqual(["drainase", "perbaikan"]);
    expect(normalizeTitleTokens("Normalisasi Saluran Drainase RW 03")).toEqual([
      "drainase",
      "perbaikan",
    ]);
    expect(normalizeTitleTokens("Pengadaan Lampu PJU Solar Cell RW 05")).toEqual([
      "cell",
      "jalan",
      "penerangan",
      "solar",
    ]);
    expect(normalizeTitleTokens("Pengadaan APE untuk PAUD Desa")).toEqual([
      "alat",
      "edukatif",
      "paud",
      "permainan",
    ]);
    expect(normalizeTitleTokens("Pembangunan Paving Jl. Usaha Tani Dusun 2")).toEqual([
      "jalan",
      "paving",
      "tani",
    ]);
  });

  it("menebak kategori dari judul kegiatan bila bidang merupakan 5 bidang umum Siskeudes", () => {
    expect(
      resolveImportedCategory("Pelaksanaan Pembangunan Desa", "Pengadaan APE untuk PAUD Desa"),
    ).toEqual({ category: "PENDIDIKAN", inferredFromTitle: true });

    expect(
      resolveImportedCategory("Pelaksanaan Pembangunan Desa", "Renovasi Posyandu Melati"),
    ).toEqual({ category: "KESEHATAN", inferredFromTitle: true });

    expect(
      resolveImportedCategory("Penanggulangan Bencana Darurat dan Mendesak", "BLT Dana Desa"),
    ).toEqual({ category: "SOSIAL_BUDAYA", inferredFromTitle: true });
  });

  it("memenuhi sifat koefisien Dice (identik = 1, asing = 0, simetris)", () => {
    const a = ["drainase", "perbaikan"];
    const b = ["drainase", "perbaikan"];
    const c = ["umkm", "pangan"];
    const d = ["air", "bersih", "perpipaan"];

    expect(diceToken(a, b)).toBe(1);
    expect(diceBigram(a, b)).toBe(1);
    expect(diceToken(a, c)).toBe(0);
    expect(diceToken([], a)).toBe(0);

    expect(diceToken(a, d)).toBeCloseTo(diceToken(d, a), 10);
    expect(diceBigram(a, d)).toBeCloseTo(diceBigram(d, a), 10);
    expect(combinedTextSimilarity(a, d)).toBeCloseTo(combinedTextSimilarity(d, a), 10);
  });
});
