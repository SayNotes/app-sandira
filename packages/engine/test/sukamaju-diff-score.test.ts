import { describe, expect, it } from "vitest";
import type { BudgetItemV2Input, ProposalV1Input } from "@sandira/shared";
import {
  classifyBudgetPair,
  computeAlignmentVotes,
  computeDiffSummary,
  computePairSimilarity,
  computePolicyDiff,
  matchProposalsToBudget,
  pairRowsManually,
  splitRejectedPair,
} from "../src";

const SUKAMAJU_V1: ProposalV1Input[] = [
  {
    id: "v1-01",
    code: "USL-2026-001",
    title: "Perbaikan Drainase RW 03",
    locationTag: "RW 03",
    category: "INFRASTRUKTUR",
    estBudget: 180_000_000,
    qvTotalVotes: 96,
    qvVoterCount: 30,
    rankOrder: 1,
  },
  {
    id: "v1-02",
    code: "USL-2026-002",
    title: "Renovasi Posyandu Melati",
    locationTag: "DUSUN I",
    category: "KESEHATAN",
    estBudget: 120_000_000,
    qvTotalVotes: 95,
    qvVoterCount: 29,
    rankOrder: 2,
  },
  {
    id: "v1-03",
    code: "USL-2026-003",
    title: "Pavingisasi Jalan Tani Dusun II",
    locationTag: "DUSUN II",
    category: "INFRASTRUKTUR",
    estBudget: 250_000_000,
    qvTotalVotes: 86,
    qvVoterCount: 25,
    rankOrder: 3,
  },
  {
    id: "v1-04",
    code: "USL-2026-004",
    title: "Pembangunan Talud Sungai Dusun III",
    locationTag: "DUSUN III",
    category: "LINGKUNGAN_BENCANA",
    estBudget: 210_000_000,
    qvTotalVotes: 84,
    qvVoterCount: 24,
    rankOrder: 4,
  },
  {
    id: "v1-05",
    code: "USL-2026-005",
    title: "Penerangan Jalan Umum Tenaga Surya RW 05",
    locationTag: "RW 05",
    category: "INFRASTRUKTUR",
    estBudget: 95_000_000,
    qvTotalVotes: 58,
    qvVoterCount: 18,
    rankOrder: 5,
  },
  {
    id: "v1-06",
    code: "USL-2026-006",
    title: "Pelatihan UMKM Olahan Pangan",
    locationTag: "SELURUH WILAYAH",
    category: "EKONOMI",
    estBudget: 40_000_000,
    qvTotalVotes: 50,
    qvVoterCount: 16,
    rankOrder: 6,
  },
  {
    id: "v1-07",
    code: "USL-2026-007",
    title: "Sumur Bor Air Bersih RW 01",
    locationTag: "RW 01",
    category: "INFRASTRUKTUR",
    estBudget: 150_000_000,
    qvTotalVotes: 41,
    qvVoterCount: 14,
    rankOrder: 7,
  },
  {
    id: "v1-08",
    code: "USL-2026-008",
    title: "Bantuan Alat Permainan Edukatif PAUD",
    locationTag: "SELURUH WILAYAH",
    category: "PENDIDIKAN",
    estBudget: 35_000_000,
    qvTotalVotes: 33,
    qvVoterCount: 12,
    rankOrder: 8,
  },
  {
    id: "v1-09",
    code: "USL-2026-009",
    title: "Pengembangan Bank Sampah RW 02",
    locationTag: "RW 02",
    category: "LINGKUNGAN_BENCANA",
    estBudget: 30_000_000,
    qvTotalVotes: 25,
    qvVoterCount: 9,
    rankOrder: 9,
  },
  {
    id: "v1-10",
    code: "USL-2026-010",
    title: "Rehab MCK Umum Dusun II",
    locationTag: "DUSUN II",
    category: "INFRASTRUKTUR",
    estBudget: 60_000_000,
    qvTotalVotes: 21,
    qvVoterCount: 8,
    rankOrder: 10,
  },
];

const SUKAMAJU_V2: BudgetItemV2Input[] = [
  {
    id: "v2-01",
    sourceRow: 1,
    title: "Normalisasi Saluran Drainase RW 03",
    locationTag: "RW 03",
    category: "INFRASTRUKTUR",
    finalBudget: 185_000_000,
    kind: "USULAN",
  },
  {
    id: "v2-02",
    sourceRow: 2,
    title: "Pembangunan Paving Jalan Usaha Tani Dusun II",
    locationTag: "DUSUN II",
    category: "INFRASTRUKTUR",
    finalBudget: 125_000_000,
    kind: "USULAN",
  },
  {
    id: "v2-03",
    sourceRow: 3,
    title: "Pengadaan Lampu PJU Solar Cell RW 05",
    locationTag: "RW 05",
    category: "INFRASTRUKTUR",
    finalBudget: 90_000_000,
    kind: "USULAN",
  },
  {
    id: "v2-04",
    sourceRow: 4,
    title: "Pelatihan Pengolahan Pangan bagi Pelaku UMKM",
    locationTag: "SELURUH WILAYAH",
    category: "EKONOMI",
    finalBudget: 40_000_000,
    kind: "USULAN",
  },
  {
    id: "v2-05",
    sourceRow: 5,
    title: "Pembangunan Sarana Air Bersih Perpipaan RW 01",
    locationTag: "RW 01",
    category: "INFRASTRUKTUR",
    finalBudget: 160_000_000,
    kind: "USULAN",
  },
  {
    id: "v2-06",
    sourceRow: 6,
    title: "Pengadaan APE untuk PAUD Desa",
    locationTag: "SELURUH WILAYAH",
    category: "PENDIDIKAN",
    finalBudget: 38_000_000,
    kind: "USULAN",
  },
  {
    id: "v2-07",
    sourceRow: 7,
    title: "Operasional Bank Sampah RW 02",
    locationTag: "RW 02",
    category: "LINGKUNGAN_BENCANA",
    finalBudget: 28_000_000,
    kind: "USULAN",
  },
  {
    id: "v2-08",
    sourceRow: 8,
    title: "Rehabilitasi MCK Umum Dusun II",
    locationTag: "DUSUN II",
    category: "INFRASTRUKTUR",
    finalBudget: 62_000_000,
    kind: "USULAN",
  },
  {
    id: "v2-09",
    sourceRow: 9,
    title: "Pengadaan Gapura & Papan Nama Kantor Desa",
    locationTag: "SELURUH WILAYAH",
    category: "PEMERINTAHAN",
    finalBudget: 210_000_000,
    kind: "USULAN",
  },
  {
    id: "v2-10",
    sourceRow: 10,
    title: "Festival & Seremonial HUT Desa",
    locationTag: "SELURUH WILAYAH",
    category: "SOSIAL_BUDAYA",
    finalBudget: 170_000_000,
    kind: "USULAN",
  },
  {
    id: "v2-11",
    sourceRow: 11,
    title: "Penghasilan Tetap & Tunjangan Perangkat Desa",
    locationTag: "SELURUH WILAYAH",
    category: "PEMERINTAHAN",
    finalBudget: 420_000_000,
    kind: "RUTIN",
  },
  {
    id: "v2-12",
    sourceRow: 12,
    title: "BLT Dana Desa",
    locationTag: "SELURUH WILAYAH",
    category: "SOSIAL_BUDAYA",
    finalBudget: 180_000_000,
    kind: "WAJIB",
  },
  {
    id: "v2-13",
    sourceRow: 13,
    title: "Ketahanan Pangan Desa",
    locationTag: "SELURUH WILAYAH",
    category: "EKONOMI",
    finalBudget: 160_000_000,
    kind: "WAJIB",
  },
];

describe("Hybrid Semantic Matching, Policy Diff & Skor Kepatuhan Aspirasi", () => {
  it("menghasilkan skor contoh Tabel 11.2 yang presisi (1.00, 0.92, 0.72)", () => {
    const drainase = computePairSimilarity(SUKAMAJU_V1[0]!, SUKAMAJU_V2[0]!);
    expect(drainase.confidence).toBe(1.0);

    const apePaud = computePairSimilarity(SUKAMAJU_V1[7]!, SUKAMAJU_V2[5]!);
    expect(apePaud.confidence).toBe(0.92);

    const airBersih = computePairSimilarity(SUKAMAJU_V1[6]!, SUKAMAJU_V2[4]!);
    expect(airBersih.confidence).toBe(0.72);
  });

  it("memenangkan Lapis 1 (kode usulan) dan membatasi beda lokasi spesifik <= 0.54", () => {
    const mismatchRw = computePairSimilarity(
      {
        title: "Perbaikan Drainase RW 03",
        category: "INFRASTRUKTUR",
        locationTag: "RW 03",
      },
      {
        title: "Perbaikan Drainase RW 05",
        category: "INFRASTRUKTUR",
        locationTag: "RW 05",
      },
    );
    expect(mismatchRw.locationCapped).toBe(true);
    expect(mismatchRw.confidence).toBe(0.54);

    const codeMatch = matchProposalsToBudget(
      [SUKAMAJU_V1[1]!], // USL-2026-002 Posyandu
      [
        {
          id: "v2-code",
          sourceRow: 1,
          refCode: "USL-2026-002",
          title: "Kegiatan Kesehatan Ibu & Anak Terpadu",
          category: "KESEHATAN",
          locationTag: "SELURUH WILAYAH",
          finalBudget: 120_000_000,
          kind: "USULAN",
        },
      ],
    );
    expect(codeMatch.pairs).toHaveLength(1);
    expect(codeMatch.pairs[0]?.matchMethod).toBe("CODE");
    expect(codeMatch.pairs[0]?.confidence).toBe(1.0);
  });

  it("mengklasifikasikan batas tepat 20.00% sebagai MATCHED dan 20.01% sebagai MODIFIED", () => {
    expect(classifyBudgetPair(100_000_000, 120_000_000).diffStatus).toBe("MATCHED");
    expect(classifyBudgetPair(100_000_000, 80_000_000).diffStatus).toBe("MATCHED");
    expect(classifyBudgetPair(100_000_000, 120_010_000).diffStatus).toBe("MODIFIED");
    expect(classifyBudgetPair(100_000_000, 79_990_000).diffStatus).toBe("MODIFIED");
  });

  it("memenuhi snapshot penuh Studi Kasus Sukamaju (Skor 62,31% & INJECTED Rp380.000.000)", () => {
    const diffRows = computePolicyDiff(SUKAMAJU_V1, SUKAMAJU_V2);
    const summary = computeDiffSummary(SUKAMAJU_V1, diffRows);

    expect(summary.counts).toEqual({
      MATCHED: 7,
      MODIFIED: 1,
      DROPPED: 2,
      INJECTED: 2,
      OUT_OF_SCOPE: 3,
    });
    expect(summary.alignmentScore).toBe(62.31);
    expect(summary.topRealized).toBe(8);
    expect(summary.topCount).toBe(10);
    expect(summary.injectedTotal).toBe(380_000_000);
    expect(summary.pendingReview).toBe(1);
    expect(summary.isProvisional).toBe(true);
    expect(summary.missingReason).toBe(5); // 2 DROPPED + 1 MODIFIED + 2 INJECTED

    // Angka yang dipakai layar untuk menjelaskan skor: 367 dari 589 suara = 62,31%
    expect(computeAlignmentVotes(SUKAMAJU_V1, diffRows)).toEqual({
      topCount: 10,
      topRealized: 8,
      totalVotes: 589,
      realizedVotes: 367,
    });

    // Cek usulan #2 dan #4 benar-benar DROPPED
    const droppedV1Ids = diffRows
      .filter((r) => r.diffStatus === "DROPPED")
      .map((r) => r.v1Id);
    expect(droppedV1Ids).toEqual(["v1-02", "v1-04"]);

    // Cek MODIFIED_WEIGHT = 1 mengikuti definisi harfiah (324 + 86) / 589 = 69.61%
    const literalSummary = computeDiffSummary(SUKAMAJU_V1, diffRows, { modifiedWeight: 1 });
    expect(literalSummary.alignmentScore).toBe(69.61);
  });

  it("mendukung penolakan pasangan oleh Auditor (pecah DROPPED + INJECTED) dan pemasangan manual", () => {
    const diffRows = computePolicyDiff(SUKAMAJU_V1, SUKAMAJU_V2);
    const pendingRow = diffRows.find((r) => r.reviewState === "PENDING")!;
    expect(pendingRow.v1Id).toBe("v1-07");

    const [dropped, injected] = splitRejectedPair(pendingRow, "USULAN");
    expect(dropped.diffStatus).toBe("DROPPED");
    expect(dropped.reviewState).toBe("REJECTED");
    expect(injected.diffStatus).toBe("INJECTED");
    expect(injected.reviewState).toBe("REJECTED");

    const manual = pairRowsManually(dropped, injected);
    expect(manual.matchMethod).toBe("MANUAL");
    expect(manual.matchConfidence).toBe(1.0);
    expect(manual.reviewState).toBe("CONFIRMED");
    expect(manual.diffStatus).toBe("MATCHED");
  });
});
