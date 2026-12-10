export interface PrecomputedTextProfile {
  tokens: readonly string[];
  tokenSet: ReadonlySet<string>;
  bigramCounts: ReadonlyMap<string, number>;
  bigramTotal: number;
}

export function buildCharBigramMultiset(joined: string): {
  counts: Map<string, number>;
  total: number;
} {
  const counts = new Map<string, number>();
  if (joined.length === 0) {
    return { counts, total: 0 };
  }
  if (joined.length === 1) {
    counts.set(joined, 1);
    return { counts, total: 1 };
  }

  let total = 0;
  for (let i = 0; i < joined.length - 1; i++) {
    const bg = joined.slice(i, i + 2);
    counts.set(bg, (counts.get(bg) ?? 0) + 1);
    total += 1;
  }
  return { counts, total };
}

/**
 * Pra-komputasi profil himpunan token & multiset bigram karakter untuk satu baris
 * agar pencocokan N x M berjalan O(N + M) alokasi memori (500 x 500 << 100 ms).
 */
export function buildTextProfile(tokens: readonly string[]): PrecomputedTextProfile {
  const tokenSet = new Set(tokens);
  const joined = tokens.join("");
  const { counts, total } = buildCharBigramMultiset(joined);
  return {
    tokens,
    tokenSet,
    bigramCounts: counts,
    bigramTotal: total,
  };
}

export function diceTokenFromSets(
  setA: ReadonlySet<string>,
  setB: ReadonlySet<string>,
): number {
  if (setA.size === 0 || setB.size === 0) {
    return 0;
  }

  const [smaller, larger] = setA.size <= setB.size ? [setA, setB] : [setB, setA];
  let intersection = 0;
  for (const token of smaller) {
    if (larger.has(token)) {
      intersection += 1;
    }
  }

  return (2 * intersection) / (setA.size + setB.size);
}

/**
 * Koefisien Sørensen–Dice pada dua himpunan token unik:
 * Dice(A, B) = 2 * |A ∩ B| / (|A| + |B|)
 */
export function diceToken(tokensA: readonly string[], tokensB: readonly string[]): number {
  return diceTokenFromSets(new Set(tokensA), new Set(tokensB));
}

export function diceBigramFromMultisets(
  countsA: ReadonlyMap<string, number>,
  totalA: number,
  countsB: ReadonlyMap<string, number>,
  totalB: number,
): number {
  if (totalA === 0 || totalB === 0) {
    return 0;
  }

  const [smaller, larger] = countsA.size <= countsB.size ? [countsA, countsB] : [countsB, countsA];
  let intersection = 0;
  for (const [bg, countSmall] of smaller) {
    const countLarge = larger.get(bg);
    if (countLarge !== undefined) {
      intersection += countSmall < countLarge ? countSmall : countLarge;
    }
  }

  return (2 * intersection) / (totalA + totalB);
}

/**
 * Koefisien Sørensen–Dice pada multiset bigram karakter dari token yang digabung tanpa spasi.
 */
export function diceBigram(tokensA: readonly string[], tokensB: readonly string[]): number {
  const joinedA = tokensA.join("");
  const joinedB = tokensB.join("");
  if (joinedA.length === 0 || joinedB.length === 0) {
    return 0;
  }

  const multiA = buildCharBigramMultiset(joinedA);
  const multiB = buildCharBigramMultiset(joinedB);
  return diceBigramFromMultisets(multiA.counts, multiA.total, multiB.counts, multiB.total);
}

export function combinedProfileSimilarity(
  profileA: PrecomputedTextProfile,
  profileB: PrecomputedTextProfile,
): number {
  const tokSim = diceTokenFromSets(profileA.tokenSet, profileB.tokenSet);
  const bgSim = diceBigramFromMultisets(
    profileA.bigramCounts,
    profileA.bigramTotal,
    profileB.bigramCounts,
    profileB.bigramTotal,
  );
  return 0.5 * tokSim + 0.5 * bgSim;
}

/**
 * Skor kemiripan teks gabungan sesuai Bagian 11.2:
 * text = 0,5 * Dice_token(A, B) + 0,5 * Dice_bigram(A, B)
 */
export function combinedTextSimilarity(
  tokensA: readonly string[],
  tokensB: readonly string[],
): number {
  return 0.5 * diceToken(tokensA, tokensB) + 0.5 * diceBigram(tokensA, tokensB);
}
