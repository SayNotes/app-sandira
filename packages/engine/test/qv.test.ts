import { describe, expect, it } from "vitest";
import {
  QvError,
  marginalCostForVoteNumber,
  nextVoteMarginalCost,
  rankProposals,
  validateBallot,
  voteCost,
} from "../src/qv";

describe("Quadratic Voting (QV)", () => {
  it("menghitung biaya kuadratik 1/3/5/8 suara = 1/9/25/64", () => {
    expect(voteCost(1)).toBe(1);
    expect(voteCost(3)).toBe(9);
    expect(voteCost(5)).toBe(25);
    expect(voteCost(8)).toBe(64);
    expect(voteCost(0)).toBe(0);
  });

  it("menghitung biaya marginal Δ(4) = 7 kredit", () => {
    expect(marginalCostForVoteNumber(1)).toBe(1);
    expect(marginalCostForVoteNumber(4)).toBe(7);
    expect(nextVoteMarginalCost(3)).toBe(7);
  });

  it("meloloskan surat suara dengan total tepat 100 kredit dan menolak 101 kredit", () => {
    const exact100 = validateBallot([
      { proposalId: "p1", votes: 8 }, // 64
      { proposalId: "p2", votes: 6 }, // 36
    ]);
    expect(exact100.credits).toBe(100);
    expect(exact100.remaining).toBe(0);
    expect(exact100.nonZeroAllocations).toHaveLength(2);

    expect(() =>
      validateBallot([
        { proposalId: "p1", votes: 8 }, // 64
        { proposalId: "p2", votes: 6 }, // 36
        { proposalId: "p3", votes: 1 }, // 1 -> 101
      ]),
    ).toThrowError(QvError);

    try {
      validateBallot([
        { proposalId: "p1", votes: 6 }, // 36
        { proposalId: "p2", votes: 8 }, // 64
        { proposalId: "p3", votes: 3 }, // 9 -> 109
      ]);
    } catch (err) {
      expect(err).toBeInstanceOf(QvError);
      expect((err as QvError).code).toBe("QV_BUDGET_EXCEEDED");
      expect((err as QvError).details).toEqual({ creditsRequested: 109, quota: 100 });
    }
  });

  it("menolak jumlah suara di luar rentang (11, -1, 2.5) dan duplikat usulan", () => {
    expect(() => validateBallot([{ proposalId: "p1", votes: 11 }])).toThrowError(/antara 0 dan 10/);
    expect(() => validateBallot([{ proposalId: "p1", votes: -1 }])).toThrowError(QvError);
    expect(() => validateBallot([{ proposalId: "p1", votes: 2.5 }])).toThrowError(QvError);

    try {
      validateBallot([
        { proposalId: "p1", votes: 2 },
        { proposalId: "p1", votes: 3 },
      ]);
      expect.unreachable("Harusnya melempar QV_DUPLICATE_PROPOSAL");
    } catch (err) {
      expect((err as QvError).code).toBe("QV_DUPLICATE_PROPOSAL");
    }
  });

  it("menyaring alokasi 0 suara dan memeriksa daftar usulan siklus yang sah", () => {
    const validSet = new Set(["p1", "p2"]);
    const res = validateBallot(
      [
        { proposalId: "p1", votes: 4 },
        { proposalId: "p2", votes: 0 },
      ],
      100,
      validSet,
    );
    expect(res.credits).toBe(16);
    expect(res.nonZeroAllocations).toEqual([{ proposalId: "p1", votes: 4 }]);

    expect(() =>
      validateBallot([{ proposalId: "p99", votes: 1 }], 100, validSet),
    ).toThrowError(QvError);
  });

  it("mengurutkan peringkat secara deterministik (suara desc -> pemilih desc -> biaya asc -> kode asc)", () => {
    const items = [
      { code: "USL-2026-004", estBudget: 100_000_000, qvTotalVotes: 50, qvVoterCount: 20 },
      { code: "USL-2026-002", estBudget: 100_000_000, qvTotalVotes: 50, qvVoterCount: 20 },
      { code: "USL-2026-003", estBudget: 80_000_000, qvTotalVotes: 50, qvVoterCount: 20 },
      { code: "USL-2026-001", estBudget: 200_000_000, qvTotalVotes: 50, qvVoterCount: 25 },
      { code: "USL-2026-005", estBudget: 300_000_000, qvTotalVotes: 60, qvVoterCount: 10 },
    ];

    const ranked = rankProposals(items);
    expect(ranked.map((r) => r.code)).toEqual([
      "USL-2026-005", // 60 suara
      "USL-2026-001", // 50 suara, 25 pemilih
      "USL-2026-003", // 50 suara, 20 pemilih, biaya 80jt
      "USL-2026-002", // 50 suara, 20 pemilih, biaya 100jt, kode 002
      "USL-2026-004", // 50 suara, 20 pemilih, biaya 100jt, kode 004
    ]);
    expect(ranked.map((r) => r.rankOrder)).toEqual([1, 2, 3, 4, 5]);
  });
});
