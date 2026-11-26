import { PracticeMode, WORD_LISTS } from "../data/wordlists";
import { KeyStat, ModeProfile } from "./storage";

export interface KeystrokeEvent {
  expected: string;
  typed: string;
  correct: boolean;
  latencyMs: number;
  prevChar: string | null;
}

export interface WeakKeySummary {
  key: string;
  score: number;
  avgMs: number;
  errorRate: number;
  samples: number;
  topConfusedWith: string | null;
}

export interface ConfusionPair {
  expected: string;
  typed: string;
  count: number;
}

const EMA_ALPHA = 0.25;
const MAX_VALID_LATENCY_MS = 1800; // ignore pauses (e.g. sipping tea or thinking)

function updateKeyStat(existing: KeyStat | undefined, correct: boolean, latencyMs: number): KeyStat {
  const clamped = Math.min(Math.max(latencyMs, 35), MAX_VALID_LATENCY_MS);
  if (!existing) {
    return {
      hits: correct ? 1 : 0,
      misses: correct ? 0 : 1,
      emaMs: clamped,
    };
  }
  const nextEma =
    latencyMs <= MAX_VALID_LATENCY_MS
      ? existing.emaMs * (1 - EMA_ALPHA) + clamped * EMA_ALPHA
      : existing.emaMs;

  return {
    hits: existing.hits + (correct ? 1 : 0),
    misses: existing.misses + (correct ? 0 : 1),
    emaMs: Math.round(nextEma),
  };
}

function normalizeText(str: string): string {
  // Avoid combining dot from Turkish capital İ -> "i\u0307"
  return str.replace(/İ/g, "i").toLowerCase();
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let idx = 0;
  while ((idx = haystack.indexOf(needle, idx)) !== -1) {
    count++;
    idx += Math.max(1, needle.length);
  }
  return count;
}

function scoreWordForFocusTargets(lowerWord: string, targets: string[]): { exact: number; partial: number } {
  let exact = 0;
  let partial = 0;

  for (const rawTarget of targets) {
    const target = normalizeText(rawTarget);
    if (!target) continue;

    if (target.includes("↔")) {
      const [a, b] = target.split("↔");
      const countA = a ? countOccurrences(lowerWord, a) : 0;
      const countB = b ? countOccurrences(lowerWord, b) : 0;
      if (countA > 0 && countB > 0) {
        exact += 8 + (countA + countB) * 2.5;
      } else if (countA > 0 || countB > 0) {
        exact += 3.2 + (countA + countB) * 1.2;
      }
    } else if (target.length >= 2) {
      const exactHits = countOccurrences(lowerWord, target);
      if (exactHits > 0) {
        exact += 7.5 + exactHits * 3;
      } else {
        // Soft fallback if exact pair is rare in the dictionary
        const chars = Array.from(new Set(target.split("")));
        const allPresent = chars.every((c) => lowerWord.includes(c));
        if (allPresent) {
          partial += 1.6;
        }
      }
    } else {
      const hits = countOccurrences(lowerWord, target);
      if (hits > 0) {
        exact += 4.5 + hits * 2;
      }
    }
  }

  return { exact, partial };
}

/** Merge a completed round's keystrokes into the user's persistent profile. */
export function recordKeystrokes(profile: ModeProfile, events: KeystrokeEvent[]): ModeProfile {
  const keys = { ...profile.keys };
  const bigrams = { ...profile.bigrams };
  const confusions = { ...profile.confusions };

  for (const ev of events) {
    if (ev.expected === " ") continue;
    const normExp = normalizeText(ev.expected);
    const normTyped = normalizeText(ev.typed);

    keys[normExp] = updateKeyStat(keys[normExp], ev.correct, ev.latencyMs);

    if (ev.prevChar && ev.prevChar !== " ") {
      const pair = `${normalizeText(ev.prevChar)}${normExp}`;
      bigrams[pair] = updateKeyStat(bigrams[pair], ev.correct, ev.latencyMs);
    }

    if (!ev.correct && normTyped && normTyped !== " ") {
      const confKey = `${normExp}=>${normTyped}`;
      confusions[confKey] = (confusions[confKey] ?? 0) + 1;
    }
  }

  return {
    ...profile,
    keys,
    bigrams,
    confusions,
  };
}

/**
 * Weakness score for a single key or bigram:
 * Combines relative slowness vs your personal median + mistake rate.
 */
export function computeWeaknessScore(stat: KeyStat, baselineMs: number): number {
  const total = stat.hits + stat.misses;
  if (total === 0) return 0;
  const errorRate = stat.misses / total;
  const speedRatio = Math.max(0, (stat.emaMs - baselineMs) / Math.max(baselineMs, 80));
  // Slight confidence ramp so 1 lucky/unlucky keypress doesn't dominate forever
  const confidence = Math.min(1, total / 6);
  return (errorRate * 3.2 + speedRatio * 1.4) * confidence;
}

export function getBaselineMs(profile: ModeProfile): number {
  const speeds = Object.values(profile.keys)
    .filter((s) => s.hits + s.misses >= 3)
    .map((s) => s.emaMs)
    .sort((a, b) => a - b);
  if (speeds.length === 0) return 180;
  return speeds[Math.floor(speeds.length / 2)];
}

export function getTopConfusions(profile: ModeProfile, limit = 6): ConfusionPair[] {
  return Object.entries(profile.confusions)
    .map(([pair, count]) => {
      const [expected, typed] = pair.split("=>");
      return { expected, typed, count };
    })
    .filter((c) => c.expected && c.typed && c.expected !== c.typed)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export function getWeakKeys(profile: ModeProfile, limit = 8): WeakKeySummary[] {
  const baseline = getBaselineMs(profile);
  const topConfByKey: Record<string, { typed: string; count: number }> = {};

  for (const [pair, count] of Object.entries(profile.confusions)) {
    const [expected, typed] = pair.split("=>");
    if (!expected || !typed || expected === typed) continue;
    if (!topConfByKey[expected] || count > topConfByKey[expected].count) {
      topConfByKey[expected] = { typed, count };
    }
  }

  return Object.entries(profile.keys)
    .filter(([, stat]) => stat.hits + stat.misses >= 2)
    .map(([key, stat]) => {
      const total = stat.hits + stat.misses;
      return {
        key,
        score: computeWeaknessScore(stat, baseline),
        avgMs: Math.round(stat.emaMs),
        errorRate: stat.misses / total,
        samples: total,
        topConfusedWith: topConfByKey[key]?.typed ?? null,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function getWeakBigrams(profile: ModeProfile, limit = 6): { pair: string; avgMs: number; errorRate: number; score: number }[] {
  const baseline = getBaselineMs(profile);
  return Object.entries(profile.bigrams)
    .filter(([, stat]) => stat.hits + stat.misses >= 2)
    .map(([pair, stat]) => {
      const total = stat.hits + stat.misses;
      return {
        pair,
        avgMs: Math.round(stat.emaMs),
        errorRate: stat.misses / total,
        score: computeWeaknessScore(stat, baseline),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Count how many dictionary words match at least one active focus target (letter, pair, or confusion). */
export function countMatchingWords(mode: PracticeMode, focusTargets: string[]): number {
  if (!focusTargets.length) return 0;
  const pool = WORD_LISTS[mode];
  let count = 0;
  for (const word of pool) {
    const { exact } = scoreWordForFocusTargets(normalizeText(word), focusTargets);
    if (exact > 0) count++;
  }
  return count;
}

/**
 * Generate a practice word list:
 * - If `focusTargets` is non-empty (single letters like "x", 2-letter pairs like "ex"/"rk",
 *   or confusion pairs like "x↔c"), builds the round specifically from words containing
 *   those exact letters/combinations!
 * - Otherwise in `adaptive` mode: ~78% of words are weighted-sampled for your weakest
 *   letters & bigrams, and ~22% are random words to keep typing rhythm natural.
 */
export function generatePracticeWords(
  mode: PracticeMode,
  profile: ModeProfile,
  count: number,
  adaptive: boolean,
  focusTargets?: string[],
): string[] {
  const pool = WORD_LISTS[mode];
  const result: string[] = [];

  const cleanTargets = (focusTargets ?? []).map((t) => normalizeText(t)).filter(Boolean);
  const baseline = getBaselineMs(profile);
  const hasStats = Object.keys(profile.keys).length >= 5;

  if (!adaptive && cleanTargets.length === 0) {
    for (let i = 0; i < count; i++) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      result.push(pick);
    }
    return result;
  }

  if (!hasStats && cleanTargets.length === 0) {
    for (let i = 0; i < count; i++) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      result.push(pick);
    }
    return result;
  }

  const keyScores: Record<string, number> = {};
  for (const [k, stat] of Object.entries(profile.keys)) {
    keyScores[k] = computeWeaknessScore(stat, baseline);
  }
  const bigramScores: Record<string, number> = {};
  for (const [bg, stat] of Object.entries(profile.bigrams)) {
    bigramScores[bg] = computeWeaknessScore(stat, baseline);
  }

  // Focused drill mode: guarantee words matching the clicked letters / 2-letter pairs / confusions
  if (cleanTargets.length > 0) {
    const exactMatches: { word: string; weight: number }[] = [];
    const partialMatches: { word: string; weight: number }[] = [];

    for (const word of pool) {
      const lower = normalizeText(word);
      const { exact, partial } = scoreWordForFocusTargets(lower, cleanTargets);
      if (exact === 0 && partial === 0) continue;

      let personalBoost = 0;
      for (let i = 0; i < lower.length; i++) {
        const ch = lower[i];
        if (keyScores[ch]) personalBoost += keyScores[ch] * 0.35;
        if (i > 0) {
          const bg = lower[i - 1] + ch;
          if (bigramScores[bg]) personalBoost += bigramScores[bg] * 0.5;
        }
      }

      const lenNorm = Math.sqrt(Math.max(lower.length, 3));
      if (exact > 0) {
        const weight = Math.pow((exact + personalBoost) / lenNorm + 0.1, 1.5);
        exactMatches.push({ word, weight });
      } else if (partial > 0) {
        const weight = Math.pow((partial + personalBoost) / lenNorm + 0.05, 1.3);
        partialMatches.push({ word, weight });
      }
    }

    // Use 100% exact matches whenever we have a healthy variety; otherwise blend partial fallbacks
    let activePool = exactMatches;
    if (exactMatches.length < 4 && partialMatches.length > 0) {
      activePool = [
        ...exactMatches.map((m) => ({ word: m.word, weight: m.weight * 4 })),
        ...partialMatches,
      ];
    } else if (activePool.length === 0) {
      // Ultimate fallback: words containing any single character from the targets
      const fallbackChars = Array.from(
        new Set(cleanTargets.join("").replace(/↔/g, "").split("")),
      );
      activePool = pool
        .filter((w) => {
          const lower = normalizeText(w);
          return fallbackChars.some((c) => lower.includes(c));
        })
        .map((word) => ({ word, weight: 1 }));
    }

    if (activePool.length > 0) {
      const totalWeight = activePool.reduce((acc, item) => acc + item.weight, 0);
      const pickFocused = (): string => {
        let r = Math.random() * totalWeight;
        for (const item of activePool) {
          r -= item.weight;
          if (r <= 0) return item.word;
        }
        return activePool[activePool.length - 1].word;
      };

      for (let i = 0; i < count; i++) {
        let candidate = pickFocused();
        if (i > 0 && activePool.length > 1) {
          let tries = 0;
          while (candidate === result[i - 1] && tries < 6) {
            candidate = pickFocused();
            tries++;
          }
        }
        result.push(candidate);
      }
      return result;
    }
  }

  // Standard adaptive mode: score every word in the dictionary
  const scored = pool.map((word) => {
    const lower = normalizeText(word);
    let score = 0.08; // baseline weight so every word still has a small chance
    for (let i = 0; i < lower.length; i++) {
      const ch = lower[i];
      if (keyScores[ch]) score += keyScores[ch];
      if (i > 0) {
        const bg = lower[i - 1] + ch;
        if (bigramScores[bg]) score += bigramScores[bg] * 1.4;
      }
    }
    // Slight preference for moderate-length words so drills stay snappy
    const normalized = score / Math.sqrt(Math.max(lower.length, 3));
    return { word, weight: Math.pow(normalized + 0.05, 1.7) };
  });

  const totalWeight = scored.reduce((acc, item) => acc + item.weight, 0);

  function pickWeighted(): string {
    let r = Math.random() * totalWeight;
    for (const item of scored) {
      r -= item.weight;
      if (r <= 0) return item.word;
    }
    return scored[scored.length - 1].word;
  }

  for (let i = 0; i < count; i++) {
    const useTargeted = Math.random() < 0.78;
    let candidate = useTargeted
      ? pickWeighted()
      : pool[Math.floor(Math.random() * pool.length)];

    // Avoid repeating the exact same word back-to-back
    if (i > 0 && candidate === result[i - 1]) {
      candidate = pickWeighted();
    }
    result.push(candidate);
  }

  return result;
}
