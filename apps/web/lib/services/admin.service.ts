import { requiresOfficialReason } from "@sandira/engine";
import {
  and,
  ballotSubmissions,
  budgetCycles,
  count,
  diffResults,
  eq,
  isNull,
  proposalsV1,
  reports,
  voterTokens,
} from "@sandira/db";
import type { AdminCycleStats } from "../api/types";
import { getReadyDb } from "../db-init";

/**
 * Angka ringkas tiap tahun anggaran (di luar simulasi) untuk halaman pengurus desa.
 * Hanya jumlah; tidak pernah memuat pilihan suara maupun identitas pemilih.
 */
export async function listAdminCycleStats(): Promise<AdminCycleStats[]> {
  const db = await getReadyDb();
  const official = isNull(budgetCycles.sandboxSessionId);

  const [cycles, proposalRows, tokenRows, ballotRows, reportRows, diffRows] = await Promise.all([
    db.select({ id: budgetCycles.id }).from(budgetCycles).where(official),
    db
      .select({ cycleId: proposalsV1.cycleId, total: count() })
      .from(proposalsV1)
      .innerJoin(budgetCycles, eq(budgetCycles.id, proposalsV1.cycleId))
      .where(official)
      .groupBy(proposalsV1.cycleId),
    db
      .select({ cycleId: voterTokens.cycleId, total: count() })
      .from(voterTokens)
      .innerJoin(budgetCycles, eq(budgetCycles.id, voterTokens.cycleId))
      .where(official)
      .groupBy(voterTokens.cycleId),
    db
      .select({ cycleId: ballotSubmissions.cycleId, total: count() })
      .from(ballotSubmissions)
      .innerJoin(budgetCycles, eq(budgetCycles.id, ballotSubmissions.cycleId))
      .where(official)
      .groupBy(ballotSubmissions.cycleId),
    db
      .select({ cycleId: reports.cycleId, total: count() })
      .from(reports)
      .innerJoin(budgetCycles, and(eq(budgetCycles.id, reports.cycleId), eq(budgetCycles.v2Revision, reports.v2Revision)))
      .where(official)
      .groupBy(reports.cycleId),
    // hanya hasil perbandingan dari unggahan anggaran terbaru
    db
      .select({
        cycleId: diffResults.cycleId,
        status: diffResults.diffStatus,
        reviewState: diffResults.reviewState,
        reasonTag: diffResults.reasonTag,
        budgetV2: diffResults.budgetV2,
      })
      .from(diffResults)
      .innerJoin(budgetCycles, and(eq(budgetCycles.id, diffResults.cycleId), eq(budgetCycles.v2Revision, diffResults.v2Revision)))
      .where(official),
  ]);

  const totalOf = (rows: Array<{ cycleId: string; total: number }>, id: string) => Number(rows.find((r) => r.cycleId === id)?.total ?? 0);

  return cycles.map(({ id }) => {
    const rows = diffRows.filter((r) => r.cycleId === id);
    return {
      cycleId: id,
      proposalCount: totalOf(proposalRows, id),
      tokenCount: totalOf(tokenRows, id),
      ballotCount: totalOf(ballotRows, id),
      reportCount: totalOf(reportRows, id),
      missingReason: rows.filter((r) => requiresOfficialReason(r.status) && !r.reasonTag).length,
      pendingReview: rows.filter((r) => r.reviewState === "PENDING").length,
      injectedTotal: rows.reduce((sum, r) => (r.status === "INJECTED" ? sum + (r.budgetV2 ?? 0) : sum), 0),
    };
  });
}
