export interface FuzzyMatchResult<T> {
  item: T;
  score: number;
  method: 'exact' | 'prefix' | 'damerau_levenshtein' | 'jaro_winkler' | 'phonetic';
  matchedRanges: Array<[number, number]>;
}

/**
 * Optimal string alignment / Damerau-Levenshtein distance
 * (counts insertions, deletions, substitutions, and adjacent transpositions as cost 1).
 */
export function damerauLevenshteinDistance(a: string, b: string): number {
  const s1 = a.toLowerCase();
  const s2 = b.toLowerCase();
  const len1 = s1.length;
  const len2 = s2.length;
  if (len1 === 0) return len2;
  if (len2 === 0) return len1;

  const dp: number[][] = Array.from({ length: len1 + 1 }, () =>
    new Array<number>(len2 + 1).fill(0)
  );

  for (let i = 0; i <= len1; i++) dp[i][0] = i;
  for (let j = 0; j <= len2; j++) dp[0][j] = j;

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        s1[i - 1] === s2[j - 2] &&
        s1[i - 2] === s2[j - 1]
      ) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
    }
  }
  return dp[len1][len2];
}

export function damerauLevenshteinSimilarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return Math.max(0, 1 - damerauLevenshteinDistance(a, b) / maxLen);
}

/**
 * Jaro-Winkler similarity (0..1) — boosts prefix matches for live typeahead.
 */
export function jaroWinklerSimilarity(a: string, b: string): number {
  const s1 = a.toLowerCase();
  const s2 = b.toLowerCase();
  if (s1 === s2) return 1;
  if (s1.length === 0 || s2.length === 0) return 0;

  const matchDistance = Math.max(0, Math.floor(Math.max(s1.length, s2.length) / 2) - 1);
  const s1Matches = new Array<boolean>(s1.length).fill(false);
  const s2Matches = new Array<boolean>(s2.length).fill(false);

  let matches = 0;
  for (let i = 0; i < s1.length; i++) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, s2.length);
    for (let j = start; j < end; j++) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue;
      s1Matches[i] = true;
      s2Matches[j] = true;
      matches++;
      break;
    }
  }

  if (matches === 0) return 0;

  let transpositions = 0;
  let k = 0;
  for (let i = 0; i < s1.length; i++) {
    if (!s1Matches[i]) continue;
    while (!s2Matches[k]) k++;
    if (s1[i] !== s2[k]) transpositions++;
    k++;
  }

  const jaro =
    (matches / s1.length +
      matches / s2.length +
      (matches - transpositions / 2) / matches) /
    3;

  let prefix = 0;
  const maxPrefix = Math.min(4, s1.length, s2.length);
  while (prefix < maxPrefix && s1[prefix] === s2[prefix]) {
    prefix++;
  }

  return Number((jaro + prefix * 0.1 * (1 - jaro)).toFixed(4));
}

/**
 * Lightweight deterministic phonetic normalization for payment-domain terms
 * (handles ph->f, w->v, th->t, doubled letters, and silent vowels).
 */
export function phoneticCode(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/th/g, 't')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'k')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/(.)\1+/g, '$1');

  if (cleaned.length <= 1) return cleaned;
  const first = cleaned[0];
  const rest = cleaned.slice(1).replace(/[aeiouy]/g, '');
  return `${first}${rest}`;
}

/**
 * Computes contiguous character ranges [start, end) in `text` matching `query` tokens.
 */
export function computeMatchRanges(text: string, query: string): Array<[number, number]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const lower = text.toLowerCase();

  const directIdx = lower.indexOf(q);
  if (directIdx !== -1) {
    return [[directIdx, directIdx + q.length]];
  }

  const ranges: Array<[number, number]> = [];
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  for (const tok of tokens) {
    const idx = lower.indexOf(tok);
    if (idx !== -1) {
      ranges.push([idx, idx + tok.length]);
    }
  }
  return ranges.sort((x, y) => x[0] - y[0]);
}

/**
 * Scores a single query string against a target label/alias using an ensemble
 * of exact, prefix, Damerau-Levenshtein, Jaro-Winkler, and phonetic matching.
 */
export function scoreFuzzyPair(
  query: string,
  target: string
): { score: number; method: FuzzyMatchResult<unknown>['method'] } {
  const q = query.trim().toLowerCase();
  const t = target.trim().toLowerCase();
  if (!q || !t) return { score: 0, method: 'exact' };

  if (q === t) return { score: 1, method: 'exact' };
  if (t.startsWith(q)) {
    return { score: Math.min(0.97, 0.86 + (q.length / t.length) * 0.1), method: 'prefix' };
  }
  if (t.includes(q) && q.length >= 3) {
    return { score: 0.88, method: 'prefix' };
  }

  const dl = damerauLevenshteinSimilarity(q, t);
  const jw = jaroWinklerSimilarity(q, t);

  const pQ = phoneticCode(q);
  const pT = phoneticCode(t);
  const phoneticMatch = pQ.length >= 3 && pT.length >= 3 && (pQ === pT || pT.startsWith(pQ));
  const phoneticScore = phoneticMatch ? 0.82 : 0;

  const best = Math.max(dl, jw * 0.96, phoneticScore);
  const method: FuzzyMatchResult<unknown>['method'] =
    phoneticScore >= dl && phoneticScore >= jw * 0.96 && phoneticMatch
      ? 'phonetic'
      : dl >= jw * 0.96
      ? 'damerau_levenshtein'
      : 'jaro_winkler';

  return { score: Number(best.toFixed(4)), method };
}

export function rankFuzzyMatches<T>(
  query: string,
  items: T[],
  getKeys: (item: T) => string[],
  minScore = 0.68,
  limit = 6
): Array<FuzzyMatchResult<T>> {
  const results: Array<FuzzyMatchResult<T>> = [];

  for (const item of items) {
    const keys = getKeys(item);
    let bestScore = 0;
    let bestMethod: FuzzyMatchResult<T>['method'] = 'exact';
    let bestRanges: Array<[number, number]> = [];

    for (const key of keys) {
      const { score, method } = scoreFuzzyPair(query, key);
      if (score > bestScore) {
        bestScore = score;
        bestMethod = method;
        bestRanges = computeMatchRanges(keys[0] ?? key, query);
      }
      // Also check individual words in multi-word keys (e.g. "Meridian Bank")
      const words = key.split(/\s+/);
      if (words.length > 1) {
        for (const w of words) {
          const wRes = scoreFuzzyPair(query, w);
          if (wRes.score > bestScore) {
            bestScore = wRes.score;
            bestMethod = wRes.method;
            bestRanges = computeMatchRanges(keys[0] ?? key, query);
          }
        }
      }
    }

    if (bestScore >= minScore) {
      results.push({
        item,
        score: bestScore,
        method: bestMethod,
        matchedRanges: bestRanges,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
