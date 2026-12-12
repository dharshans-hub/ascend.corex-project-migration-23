export function normalizeSpoken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.,!?।_'’()-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function levenshtein(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        (current[j - 1] ?? 0) + 1,
        (previous[j] ?? 0) + 1,
        (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length] ?? 0;
}

function containsPhrase(text: string, phrase: string): boolean {
  if (!/^[\x20-\x7e]+$/.test(phrase)) return text.includes(phrase);
  return ` ${text} `.includes(` ${phrase} `);
}

/** Best phrase similarity, including small recognition errors in one or more words. */
export function aliasSimilarity(utterance: string, alias: string): number {
  const text = normalizeSpoken(utterance);
  const target = normalizeSpoken(alias);
  if (!text || !target) return 0;
  if (containsPhrase(text, target)) return 1;
  if (target.length < 4) return 0;

  const words = text.split(" ");
  const targetWords = target.split(" ");
  const windowSizes = targetWords.length > 1 ? [targetWords.length - 1, targetWords.length, targetWords.length + 1] : [1];
  let best = 0;
  for (const size of windowSizes) {
    if (size < 1) continue;
    for (let i = 0; i + size <= words.length; i += 1) {
      const candidate = words.slice(i, i + size).join(" ");
      const distance = levenshtein(candidate, target);
      const score = 1 - distance / Math.max(candidate.length, target.length);
      if (score > best) best = score;
    }
  }
  return best;
}

export type AliasCandidate<T> = { value: T; aliases: string[] };
export type AliasMatch<T> = { value: T; alias: string; score: number };

/** Long exact aliases win; fuzzy matches need enough similarity to avoid ordinary-word guesses. */
export function bestAliasMatch<T>(
  utterance: string,
  candidates: AliasCandidate<T>[],
): AliasMatch<T> | null {
  let best: AliasMatch<T> | null = null;
  for (const candidate of candidates) {
    for (const alias of candidate.aliases) {
      const score = aliasSimilarity(utterance, alias);
      const threshold = normalizeSpoken(alias).length <= 6 ? 0.74 : 0.7;
      if (score < threshold) continue;
      const exactBonus = score === 1 ? normalizeSpoken(alias).length / 1000 : 0;
      const weighted = score + exactBonus;
      const bestWeighted = best ? best.score + (best.score === 1 ? normalizeSpoken(best.alias).length / 1000 : 0) : 0;
      if (!best || weighted > bestWeighted) best = { value: candidate.value, alias, score };
    }
  }
  return best;
}
