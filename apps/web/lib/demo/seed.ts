import type { BudgetItemV2Input } from "@sandira/shared";
import { computePolicyDiff } from "@sandira/engine/diff";
import { computeDiffSummary } from "@sandira/engine/score";
import { rankProposals } from "@sandira/engine/qv";
import { CASE_STUDIES, buildCaseStudyV2Csv, type CaseStudyDefinition } from "@sandira/seed-data/cases";
import type { CaseSlug, DemoProposal } from "./types";

export function getCase(slug: CaseSlug): CaseStudyDefinition {
  const def = CASE_STUDIES.find((c) => c.slug === slug);
  if (!def) throw new Error(`Studi kasus "${slug}" tidak ditemukan.`);
  return def;
}

export function seedProposals(slug: CaseSlug, withVotes: boolean): DemoProposal[] {
  return getCase(slug).proposalsV1.map((p) => ({
    id: p.code.toLowerCase(),
    code: p.code,
    title: p.title,
    description: p.description,
    category: p.category,
    locationTag: p.locationTag,
    estBudget: p.estBudget,
    proposer: p.proposer,
    qvTotalVotes: withVotes ? p.qvTotalVotes : 0,
    qvVoterCount: withVotes ? p.qvVoterCount : 0,
    baseVotes: withVotes ? p.qvTotalVotes : 0,
    baseVoters: withVotes ? p.qvVoterCount : 0,
  }));
}

export function seedV2Items(slug: CaseSlug): BudgetItemV2Input[] {
  return getCase(slug).itemsV2.map((item) => ({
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
}

export function seedV2Csv(slug: CaseSlug): string {
  return buildCaseStudyV2Csv(getCase(slug));
}

/** Hasil diff + skor studi kasus, dihitung engine yang sama (dipakai di beranda). */
export function caseSnapshot(slug: CaseSlug) {
  const proposals = seedProposals(slug, true);
  const items = seedV2Items(slug);
  const rows = computePolicyDiff(proposals, items);
  const summary = computeDiffSummary(proposals, rows);
  const ranked = rankProposals(proposals);
  return { def: getCase(slug), proposals: ranked, items, rows, summary };
}
