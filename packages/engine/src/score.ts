import {
  MODIFIED_WEIGHT,
  TOP_N_FOR_SCORE,
  type DiffComputationRow,
  type DiffSummaryDto,
  type ProposalV1Input,
  type ReasonTag,
} from "@sandira/shared";
import { countDiffStatuses, requiresOfficialReason } from "./diff";
import { rankProposals } from "./qv";

export interface ScoreOptions {
  topN?: number;
  modifiedWeight?: number;
}

export interface DiffRowForSummary extends DiffComputationRow {
  reasonTag?: ReasonTag | null;
}

/** Angka di balik Skor Kepatuhan Aspirasi, untuk menjelaskan cara hitungnya di layar. */
export interface AlignmentVotes {
  topCount: number;
  topRealized: number;
  /** Seluruh suara warga pada usulan teratas. */
  totalVotes: number;
  /** Suara pada usulan yang masuk anggaran, setelah diberi bobot. */
  realizedVotes: number;
}

/**
 * Pembilang dan penyebut Skor Kepatuhan Aspirasi (Bagian 11.4):
 * S = (Σ_{i ∈ TopN} w_i * suara_i) / (Σ_{i ∈ TopN} suara_i) * 100
 * w_i = 1 (MATCHED), modifiedWeight = 0,5 (MODIFIED), 0 (DROPPED).
 */
export function computeAlignmentVotes(
  proposalsV1: readonly ProposalV1Input[],
  diffRows: readonly DiffRowForSummary[],
  options: ScoreOptions = {},
): AlignmentVotes {
  const topN = options.topN ?? TOP_N_FOR_SCORE;
  const modifiedWeight = options.modifiedWeight ?? MODIFIED_WEIGHT;

  const ranked = rankProposals(proposalsV1);
  const topProposals = ranked.slice(0, topN);

  const rowByV1Id = new Map<string, DiffRowForSummary>();
  for (const row of diffRows) {
    if (row.v1Id) {
      rowByV1Id.set(row.v1Id, row);
    }
  }

  let totalVotes = 0;
  let realizedVotes = 0;
  let topRealized = 0;

  for (const proposal of topProposals) {
    const votes = proposal.qvTotalVotes;
    totalVotes += votes;
    const diffRow = rowByV1Id.get(proposal.id);

    if (!diffRow) continue;

    if (diffRow.diffStatus === "MATCHED") {
      realizedVotes += 1 * votes;
      topRealized += 1;
    } else if (diffRow.diffStatus === "MODIFIED") {
      realizedVotes += modifiedWeight * votes;
      topRealized += 1;
    }
  }

  return { topCount: topProposals.length, topRealized, totalVotes, realizedVotes };
}

/** Menghitung Skor Kepatuhan Aspirasi dan ringkasan dasbor diff. */
export function computeDiffSummary(
  proposalsV1: readonly ProposalV1Input[],
  diffRows: readonly DiffRowForSummary[],
  options: ScoreOptions = {},
): DiffSummaryDto {
  const { topCount, topRealized, totalVotes, realizedVotes } = computeAlignmentVotes(proposalsV1, diffRows, options);

  const alignmentScore =
    totalVotes > 0
      ? Math.round((realizedVotes / totalVotes) * 10000) / 100
      : 0;

  let injectedTotal = 0;
  let missingReason = 0;
  let pendingReview = 0;

  for (const row of diffRows) {
    if (row.diffStatus === "INJECTED" && row.budgetV2 !== null) {
      injectedTotal += row.budgetV2;
    }
    if (requiresOfficialReason(row.diffStatus) && !row.reasonTag) {
      missingReason += 1;
    }
    if (row.reviewState === "PENDING") {
      pendingReview += 1;
    }
  }

  return {
    alignmentScore,
    isProvisional: pendingReview > 0,
    topRealized,
    topCount,
    injectedTotal,
    counts: countDiffStatuses(diffRows),
    missingReason,
    pendingReview,
  };
}
