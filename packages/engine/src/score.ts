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

/**
 * Menghitung Skor Kepatuhan Aspirasi (Bagian 11.4) dan ringkasan dasbor diff:
 * S = (Σ_{i ∈ TopN} w_i * suara_i) / (Σ_{i ∈ TopN} suara_i) * 100
 * w_i = 1 (MATCHED), modifiedWeight = 0,5 (MODIFIED), 0 (DROPPED).
 */
export function computeDiffSummary(
  proposalsV1: readonly ProposalV1Input[],
  diffRows: readonly DiffRowForSummary[],
  options: ScoreOptions = {},
): DiffSummaryDto {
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

  let totalTopVotes = 0;
  let weightedRealizedVotes = 0;
  let topRealized = 0;

  for (const proposal of topProposals) {
    const votes = proposal.qvTotalVotes;
    totalTopVotes += votes;
    const diffRow = rowByV1Id.get(proposal.id);

    if (!diffRow) continue;

    if (diffRow.diffStatus === "MATCHED") {
      weightedRealizedVotes += 1 * votes;
      topRealized += 1;
    } else if (diffRow.diffStatus === "MODIFIED") {
      weightedRealizedVotes += modifiedWeight * votes;
      topRealized += 1;
    }
  }

  const alignmentScore =
    totalTopVotes > 0
      ? Math.round((weightedRealizedVotes / totalTopVotes) * 10000) / 100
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
    topCount: topProposals.length,
    injectedTotal,
    counts: countDiffStatuses(diffRows),
    missingReason,
    pendingReview,
  };
}
