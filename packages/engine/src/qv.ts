import {
  CREDIT_QUOTA,
  MAX_VOTES_PER_PROPOSAL,
  SandiraError,
  type BallotAllocation,
  type ErrorCode,
} from "@sandira/shared";

export class QvError extends SandiraError {
  constructor(code: ErrorCode, message?: string, details?: Record<string, unknown>) {
    super(code, message, details);
    this.name = "QvError";
  }
}

/**
 * Biaya total untuk memberi `votes` suara pada satu usulan: cost(v) = v^2
 */
export function voteCost(votes: number): number {
  if (!Number.isInteger(votes) || votes < 0) {
    throw new QvError("QV_VOTES_OUT_OF_RANGE");
  }
  return votes * votes;
}

/**
 * Biaya tambahan (marginal) untuk naik ke suara ke-k (k >= 1): Δ(k) = k^2 - (k-1)^2 = 2k - 1
 * Contoh: k = 4 -> +7 kredit untuk suara ke-4
 */
export function marginalCostForVoteNumber(k: number): number {
  if (!Number.isInteger(k) || k < 1) {
    throw new QvError("QV_VOTES_OUT_OF_RANGE", "Nomor urutan suara harus bilangan bulat >= 1.");
  }
  return 2 * k - 1;
}

/**
 * Biaya tambahan untuk menekan tombol + dari jumlah suara saat ini (`currentVotes`).
 */
export function nextVoteMarginalCost(currentVotes: number): number {
  return marginalCostForVoteNumber(currentVotes + 1);
}

export interface ValidatedBallotResult {
  credits: number;
  remaining: number;
  nonZeroAllocations: BallotAllocation[];
}

/**
 * Validasi surat suara Quadratic Voting secara deterministik di server.
 * Menolak seluruh request apabila ada satu saja alokasi yang tidak sah.
 */
export function validateBallot(
  allocs: readonly BallotAllocation[],
  quota: number = CREDIT_QUOTA,
  validProposalIds?: ReadonlySet<string>,
): ValidatedBallotResult {
  const seenIds = new Set<string>();
  let credits = 0;
  const nonZeroAllocations: BallotAllocation[] = [];

  for (const alloc of allocs) {
    if (
      typeof alloc.votes !== "number" ||
      !Number.isInteger(alloc.votes) ||
      alloc.votes < 0 ||
      alloc.votes > MAX_VOTES_PER_PROPOSAL
    ) {
      throw new QvError(
        "QV_VOTES_OUT_OF_RANGE",
        `Jumlah suara (${String(alloc.votes)}) tidak valid. Suara harus bilangan bulat antara 0 dan ${MAX_VOTES_PER_PROPOSAL}.`,
        { proposalId: alloc.proposalId, votes: alloc.votes, maxVotes: MAX_VOTES_PER_PROPOSAL },
      );
    }

    if (seenIds.has(alloc.proposalId)) {
      throw new QvError(
        "QV_DUPLICATE_PROPOSAL",
        "Usulan yang sama tidak boleh dikirim lebih dari satu kali dalam satu surat suara.",
        { proposalId: alloc.proposalId },
      );
    }
    seenIds.add(alloc.proposalId);

    if (validProposalIds && !validProposalIds.has(alloc.proposalId)) {
      throw new QvError(
        "VALIDATION_ERROR",
        "Terdapat usulan yang bukan bagian dari siklus anggaran ini.",
        { proposalId: alloc.proposalId },
      );
    }

    credits += alloc.votes * alloc.votes;
    if (alloc.votes > 0) {
      nonZeroAllocations.push({ proposalId: alloc.proposalId, votes: alloc.votes });
    }
  }

  if (credits > quota) {
    throw new QvError(
      "QV_BUDGET_EXCEEDED",
      `Total kredit ${credits} melebihi kuota ${quota}. Kurangi suara pada salah satu usulan.`,
      { creditsRequested: credits, quota },
    );
  }

  return {
    credits,
    remaining: quota - credits,
    nonZeroAllocations,
  };
}

export interface RankableProposal {
  code: string;
  estBudget: number;
  qvTotalVotes: number;
  qvVoterCount: number;
}

/**
 * Mengurutkan usulan secara deterministik:
 * 1. Total suara menurun
 * 2. Jumlah pemilih menurun
 * 3. Estimasi biaya menaik
 * 4. Kode usulan menaik (leksikografis)
 */
export function rankProposals<T extends RankableProposal>(
  proposals: readonly T[],
): Array<T & { rankOrder: number }> {
  const sorted = [...proposals].sort((a, b) => {
    if (b.qvTotalVotes !== a.qvTotalVotes) {
      return b.qvTotalVotes - a.qvTotalVotes;
    }
    if (b.qvVoterCount !== a.qvVoterCount) {
      return b.qvVoterCount - a.qvVoterCount;
    }
    if (a.estBudget !== b.estBudget) {
      return a.estBudget - b.estBudget;
    }
    return a.code.localeCompare(b.code, "en");
  });

  return sorted.map((item, idx) => ({
    ...item,
    rankOrder: idx + 1,
  }));
}
