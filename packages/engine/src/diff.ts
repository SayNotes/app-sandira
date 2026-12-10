import {
  BUDGET_TOLERANCE,
  type BudgetItemV2Input,
  type DiffComputationRow,
  type DiffCounts,
  type DiffStatus,
  type ItemKind,
  type ProposalV1Input,
} from "@sandira/shared";
import { matchProposalsToBudget } from "./match";
import { rankProposals } from "./qv";

export interface BudgetPairClassification {
  diffStatus: Extract<DiffStatus, "MATCHED" | "MODIFIED">;
  budgetDelta: number;
  deltaPct: number;
}

/**
 * Klasifikasi selisih pagu V1 vs V2 (Bagian 11.3):
 * Δ% = (pagu V2 - pagu V1) / pagu V1 * 100, dibulatkan 2 desimal.
 * Tepat 20,00% masih MATCHED; > 20,00% adalah MODIFIED.
 */
export function classifyBudgetPair(
  budgetV1: number,
  budgetV2: number,
  tolerance: number = BUDGET_TOLERANCE,
): BudgetPairClassification {
  const budgetDelta = budgetV2 - budgetV1;
  const deltaPct =
    budgetV1 === 0
      ? budgetV2 === 0
        ? 0
        : 100
      : Math.round(((budgetV2 - budgetV1) / budgetV1) * 10000) / 100;

  const maxPct = Math.round(tolerance * 10000) / 100;
  const diffStatus: "MATCHED" | "MODIFIED" =
    Math.abs(deltaPct) <= maxPct ? "MATCHED" : "MODIFIED";

  return {
    diffStatus,
    budgetDelta,
    deltaPct,
  };
}

export function classifyUnmatchedV2Kind(kind: ItemKind): Extract<DiffStatus, "INJECTED" | "OUT_OF_SCOPE"> {
  return kind === "USULAN" ? "INJECTED" : "OUT_OF_SCOPE";
}

/**
 * Menjalankan pencocokan + klasifikasi diff lengkap V1 vs V2 dan mengurutkan baris sesuai Bagian 10.3:
 * 1. Baris berpasangan & DROPPED mengikuti peringkat V1 menaik
 * 2. INJECTED diurutkan berdasarkan nominal terbesar menurun (tie-break sourceRow menaik)
 * 3. OUT_OF_SCOPE diurutkan berdasarkan sourceRow menaik
 */
export function computePolicyDiff(
  proposalsV1: readonly ProposalV1Input[],
  itemsV2: readonly BudgetItemV2Input[],
  tolerance: number = BUDGET_TOLERANCE,
): DiffComputationRow[] {
  const rankedV1 = rankProposals(proposalsV1);
  const v1Map = new Map<string, (typeof rankedV1)[number]>();
  for (const p of rankedV1) {
    v1Map.set(p.id, p);
  }

  const v2Map = new Map<string, BudgetItemV2Input>();
  for (const item of itemsV2) {
    v2Map.set(item.id, item);
  }

  const matching = matchProposalsToBudget(rankedV1, itemsV2);
  const pairByV1 = new Map(matching.pairs.map((p) => [p.v1Id, p]));

  const v1OrderedRows: DiffComputationRow[] = [];

  for (const v1 of rankedV1) {
    const pair = pairByV1.get(v1.id);
    if (pair) {
      const v2 = v2Map.get(pair.v2Id)!;
      const cls = classifyBudgetPair(v1.estBudget, v2.finalBudget, tolerance);
      v1OrderedRows.push({
        v1Id: v1.id,
        v2Id: v2.id,
        diffStatus: cls.diffStatus,
        matchMethod: pair.matchMethod,
        matchConfidence: pair.confidence,
        reviewState: pair.reviewState,
        budgetV1: v1.estBudget,
        budgetV2: v2.finalBudget,
        budgetDelta: cls.budgetDelta,
        deltaPct: cls.deltaPct,
      });
    } else {
      v1OrderedRows.push({
        v1Id: v1.id,
        v2Id: null,
        diffStatus: "DROPPED",
        matchMethod: "NONE",
        matchConfidence: null,
        reviewState: "NOT_REQUIRED",
        budgetV1: v1.estBudget,
        budgetV2: null,
        budgetDelta: null,
        deltaPct: null,
      });
    }
  }

  const unmatchedV2Items = matching.unmatchedV2Ids
    .map((id) => v2Map.get(id)!)
    .filter(Boolean);

  const injectedRows: DiffComputationRow[] = unmatchedV2Items
    .filter((item) => item.kind === "USULAN")
    .sort((a, b) => {
      if (b.finalBudget !== a.finalBudget) {
        return b.finalBudget - a.finalBudget;
      }
      return a.sourceRow - b.sourceRow;
    })
    .map((item) => ({
      v1Id: null,
      v2Id: item.id,
      diffStatus: "INJECTED",
      matchMethod: "NONE",
      matchConfidence: null,
      reviewState: "NOT_REQUIRED",
      budgetV1: null,
      budgetV2: item.finalBudget,
      budgetDelta: null,
      deltaPct: null,
    }));

  const outOfScopeRows: DiffComputationRow[] = unmatchedV2Items
    .filter((item) => item.kind !== "USULAN")
    .sort((a, b) => a.sourceRow - b.sourceRow)
    .map((item) => ({
      v1Id: null,
      v2Id: item.id,
      diffStatus: "OUT_OF_SCOPE",
      matchMethod: "NONE",
      matchConfidence: null,
      reviewState: "NOT_REQUIRED",
      budgetV1: null,
      budgetV2: item.finalBudget,
      budgetDelta: null,
      deltaPct: null,
    }));

  return [...v1OrderedRows, ...injectedRows, ...outOfScopeRows];
}

/**
 * Memecah satu pasangan diff yang ditolak Auditor menjadi dua baris: DROPPED + INJECTED/OUT_OF_SCOPE (Bagian 11.3).
 */
export function splitRejectedPair(
  row: DiffComputationRow,
  v2Kind: ItemKind = "USULAN",
): [DiffComputationRow, DiffComputationRow] {
  if (!row.v1Id || !row.v2Id) {
    throw new Error("Hanya baris berpasangan V1-V2 yang dapat ditolak dan dipecah.");
  }

  const droppedRow: DiffComputationRow = {
    v1Id: row.v1Id,
    v2Id: null,
    diffStatus: "DROPPED",
    matchMethod: "NONE",
    matchConfidence: null,
    reviewState: "REJECTED",
    budgetV1: row.budgetV1,
    budgetV2: null,
    budgetDelta: null,
    deltaPct: null,
  };

  const v2UnmatchedRow: DiffComputationRow = {
    v1Id: null,
    v2Id: row.v2Id,
    diffStatus: classifyUnmatchedV2Kind(v2Kind),
    matchMethod: "NONE",
    matchConfidence: null,
    reviewState: "REJECTED",
    budgetV1: null,
    budgetV2: row.budgetV2,
    budgetDelta: null,
    deltaPct: null,
  };

  return [droppedRow, v2UnmatchedRow];
}

/**
 * Menggabungkan satu baris DROPPED dan satu baris INJECTED atas konfirmasi manual Auditor (Bagian 11.3).
 */
export function pairRowsManually(
  droppedRow: Pick<DiffComputationRow, "v1Id" | "budgetV1">,
  injectedRow: Pick<DiffComputationRow, "v2Id" | "budgetV2">,
  tolerance: number = BUDGET_TOLERANCE,
): DiffComputationRow {
  if (!droppedRow.v1Id || droppedRow.budgetV1 === null) {
    throw new Error("Baris V1 (DROPPED) tidak valid untuk pemasangan manual.");
  }
  if (!injectedRow.v2Id || injectedRow.budgetV2 === null) {
    throw new Error("Baris V2 (INJECTED) tidak valid untuk pemasangan manual.");
  }

  const cls = classifyBudgetPair(droppedRow.budgetV1, injectedRow.budgetV2, tolerance);
  return {
    v1Id: droppedRow.v1Id,
    v2Id: injectedRow.v2Id,
    diffStatus: cls.diffStatus,
    matchMethod: "MANUAL",
    matchConfidence: 1.0,
    reviewState: "CONFIRMED",
    budgetV1: droppedRow.budgetV1,
    budgetV2: injectedRow.budgetV2,
    budgetDelta: cls.budgetDelta,
    deltaPct: cls.deltaPct,
  };
}

export function countDiffStatuses(rows: readonly Pick<DiffComputationRow, "diffStatus">[]): DiffCounts {
  const counts: DiffCounts = {
    MATCHED: 0,
    MODIFIED: 0,
    DROPPED: 0,
    INJECTED: 0,
    OUT_OF_SCOPE: 0,
  };
  for (const r of rows) {
    counts[r.diffStatus] += 1;
  }
  return counts;
}

export function requiresOfficialReason(status: DiffStatus): boolean {
  return status === "DROPPED" || status === "MODIFIED" || status === "INJECTED";
}
