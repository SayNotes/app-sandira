import type { BudgetItemV2Input } from "@sandira/shared";
import { computePolicyDiff } from "@sandira/engine/diff";
import { computeDiffSummary } from "@sandira/engine/score";
import { rankProposals } from "@sandira/engine/qv";
import { CASE_STUDIES, type CaseStudyDefinition } from "@sandira/seed-data/cases";

export type CaseSlug = CaseStudyDefinition["slug"];

function getCase(slug: CaseSlug): CaseStudyDefinition {
  const def = CASE_STUDIES.find((c) => c.slug === slug);
  if (!def) throw new Error(`Studi kasus "${slug}" tidak ditemukan.`);
  return def;
}

/**
 * Hasil diff + skor studi kasus untuk beranda. Dihitung di server (Server Component)
 * memakai @sandira/engine yang sama dengan Route Handler.
 */
export function caseSnapshot(slug: CaseSlug) {
  const def = getCase(slug);
  const proposals = def.proposalsV1.map((p) => ({
    id: p.code.toLowerCase(),
    code: p.code,
    title: p.title,
    category: p.category,
    locationTag: p.locationTag,
    estBudget: p.estBudget,
    qvTotalVotes: p.qvTotalVotes,
    qvVoterCount: p.qvVoterCount,
  }));
  const items: BudgetItemV2Input[] = def.itemsV2.map((item) => ({
    id: `v2-r${item.sourceRow}`,
    sourceRow: item.sourceRow,
    refCode: item.refCode ?? null,
    title: item.title,
    category: item.category,
    locationTag: item.locationTag,
    finalBudget: item.finalBudget,
    kind: item.kind,
    fundingSource: item.fundingSource,
  }));
  const rows = computePolicyDiff(proposals, items);
  const summary = computeDiffSummary(proposals, rows);
  return { def, proposals: rankProposals(proposals), items, rows, summary };
}
