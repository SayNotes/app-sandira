import {
  AUTO_MATCH_THRESHOLD,
  LOCATION_MISMATCH_CAP,
  MATCH_WEIGHT_CATEGORY,
  MATCH_WEIGHT_LOCATION,
  MATCH_WEIGHT_TEXT,
  REVIEW_MATCH_THRESHOLD,
  type BudgetItemV2Input,
  type MatchMethod,
  type ProposalV1Input,
  type ReviewState,
} from "@sandira/shared";
import { normalizeLocation, normalizeTitleTokens } from "./normalize";
import {
  buildTextProfile,
  combinedProfileSimilarity,
  type PrecomputedTextProfile,
} from "./similarity";
import { rankProposals } from "./qv";

export interface MatchedPair {
  v1Id: string;
  v2Id: string;
  confidence: number;
  rawScore: number;
  matchMethod: Extract<MatchMethod, "CODE" | "AUTO">;
  reviewState: Extract<ReviewState, "NOT_REQUIRED" | "PENDING">;
}

export interface MatchingResult {
  pairs: MatchedPair[];
  unmatchedV1Ids: string[];
  unmatchedV2Ids: string[];
}

export interface PairScoreBreakdown {
  textScore: number;
  categoryScore: number;
  locationScore: number;
  locationCapped: boolean;
  rawScore: number;
  confidence: number;
}

export interface PrecomputedItemProfile {
  profile: PrecomputedTextProfile;
  location: string;
}

/**
 * Menghitung skor kemiripan Lapis 2 antara satu usulan V1 dan satu pos V2.
 */
export function computePairSimilarity(
  v1: Pick<ProposalV1Input, "title" | "category" | "locationTag">,
  v2: Pick<BudgetItemV2Input, "title" | "category" | "locationTag">,
  precomputedV1?: PrecomputedItemProfile,
  precomputedV2?: PrecomputedItemProfile,
): PairScoreBreakdown {
  const locA = precomputedV1?.location ?? normalizeLocation(v1.locationTag, v1.title);
  const locB = precomputedV2?.location ?? normalizeLocation(v2.locationTag, v2.title);

  let locationScore = 0;
  let locationCapped = false;

  if (locA === locB) {
    locationScore = 1;
  } else if (locA === "SELURUH WILAYAH" || locB === "SELURUH WILAYAH") {
    locationScore = 0.5;
  } else {
    locationScore = 0;
    locationCapped = true;
  }

  const profileA = precomputedV1?.profile ?? buildTextProfile(normalizeTitleTokens(v1.title));
  const profileB = precomputedV2?.profile ?? buildTextProfile(normalizeTitleTokens(v2.title));

  const textScore = combinedProfileSimilarity(profileA, profileB);
  const categoryScore = v1.category === v2.category ? 1 : 0;

  let rawScore =
    MATCH_WEIGHT_TEXT * textScore +
    MATCH_WEIGHT_CATEGORY * categoryScore +
    MATCH_WEIGHT_LOCATION * locationScore;

  if (locationCapped && rawScore > LOCATION_MISMATCH_CAP) {
    rawScore = LOCATION_MISMATCH_CAP;
  }

  const confidence = Math.round(rawScore * 100) / 100;

  return {
    textScore,
    categoryScore,
    locationScore,
    locationCapped,
    rawScore,
    confidence,
  };
}

/**
 * Hybrid Semantic Matching 3 Lapis (Bagian 11.2).
 */
export function matchProposalsToBudget(
  proposalsV1: readonly ProposalV1Input[],
  itemsV2: readonly BudgetItemV2Input[],
): MatchingResult {
  const rankedV1 = rankProposals(proposalsV1).map((p, idx) => ({
    ...p,
    effectiveRank: p.rankOrder ?? idx + 1,
  }));
  const sortedV2 = [...itemsV2].sort((a, b) => a.sourceRow - b.sourceRow);

  const usedV1 = new Set<string>();
  const usedV2 = new Set<string>();
  const pairs: MatchedPair[] = [];

  // Lapis 1 — Pencocokan lewat kode usulan (refCode)
  const v1ByCode = new Map<string, (typeof rankedV1)[number]>();
  for (const p of rankedV1) {
    v1ByCode.set(p.code.trim().toUpperCase(), p);
  }

  for (const item of sortedV2) {
    const ref = item.refCode?.trim().toUpperCase();
    if (!ref) continue;
    const targetV1 = v1ByCode.get(ref);
    if (targetV1 && !usedV1.has(targetV1.id) && !usedV2.has(item.id)) {
      usedV1.add(targetV1.id);
      usedV2.add(item.id);
      pairs.push({
        v1Id: targetV1.id,
        v2Id: item.id,
        confidence: 1.0,
        rawScore: 1.0,
        matchMethod: "CODE",
        reviewState: "NOT_REQUIRED",
      });
    }
  }

  // Pra-komputasi profil himpunan token, bigram, dan lokasi sekali per baris
  const remainingV1 = rankedV1
    .filter((p) => !usedV1.has(p.id))
    .map((p) => ({
      proposal: p,
      pre: {
        profile: buildTextProfile(normalizeTitleTokens(p.title)),
        location: normalizeLocation(p.locationTag, p.title),
      },
    }));

  const remainingV2 = sortedV2
    .filter((item) => !usedV2.has(item.id))
    .map((item) => ({
      item,
      pre: {
        profile: buildTextProfile(normalizeTitleTokens(item.title)),
        location: normalizeLocation(item.locationTag, item.title),
      },
    }));

  interface Candidate {
    v1Id: string;
    v2Id: string;
    v1Rank: number;
    v2Row: number;
    rawScore: number;
    confidence: number;
  }

  const candidates: Candidate[] = [];

  for (const entryV1 of remainingV1) {
    const locA = entryV1.pre.location;
    const locASpecific = locA !== "SELURUH WILAYAH";

    for (const entryV2 of remainingV2) {
      const locB = entryV2.pre.location;
      // Aturan keras Bagian 11.2: kedua lokasi spesifik dan berbeda -> skor dibatasi <= 0,54 (< 0,55)
      if (locASpecific && locB !== "SELURUH WILAYAH" && locA !== locB) {
        continue;
      }

      const breakdown = computePairSimilarity(
        entryV1.proposal,
        entryV2.item,
        entryV1.pre,
        entryV2.pre,
      );

      if (breakdown.confidence >= REVIEW_MATCH_THRESHOLD) {
        candidates.push({
          v1Id: entryV1.proposal.id,
          v2Id: entryV2.item.id,
          v1Rank: entryV1.proposal.effectiveRank,
          v2Row: entryV2.item.sourceRow,
          rawScore: breakdown.rawScore,
          confidence: breakdown.confidence,
        });
      }
    }
  }

  // Lapis 3 — Urutkan menurun berdasarkan skor, lalu peringkat V1 menaik, lalu source_row V2 menaik
  candidates.sort((a, b) => {
    if (b.confidence !== a.confidence) {
      return b.confidence - a.confidence;
    }
    const rawDiff = Math.round((b.rawScore - a.rawScore) * 1_000_000);
    if (rawDiff !== 0) {
      return rawDiff;
    }
    if (a.v1Rank !== b.v1Rank) {
      return a.v1Rank - b.v1Rank;
    }
    return a.v2Row - b.v2Row;
  });

  for (const cand of candidates) {
    if (usedV1.has(cand.v1Id) || usedV2.has(cand.v2Id)) {
      continue;
    }
    usedV1.add(cand.v1Id);
    usedV2.add(cand.v2Id);

    const reviewState: "NOT_REQUIRED" | "PENDING" =
      cand.confidence >= AUTO_MATCH_THRESHOLD ? "NOT_REQUIRED" : "PENDING";

    pairs.push({
      v1Id: cand.v1Id,
      v2Id: cand.v2Id,
      confidence: cand.confidence,
      rawScore: cand.rawScore,
      matchMethod: "AUTO",
      reviewState,
    });
  }

  const unmatchedV1Ids = rankedV1.filter((p) => !usedV1.has(p.id)).map((p) => p.id);
  const unmatchedV2Ids = sortedV2.filter((i) => !usedV2.has(i.id)).map((i) => i.id);

  return {
    pairs,
    unmatchedV1Ids,
    unmatchedV2Ids,
  };
}
