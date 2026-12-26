import type { Sounds } from "./report";

/** Below this, a word was hard to recognise even with an Indian accent. */
const UNCLEAR = 60;
/** Below this average, the text and the recording probably do not match. */
const NOT_A_MATCH = 45;

const plain = (word: string) => word.toLowerCase().replace(/[^\p{L}']/gu, "");

/**
 * Sums up one answer. Short words such as "the" are skipped, because everyone
 * says them quickly. Returns `null` when the result cannot be trusted.
 */
export function readSounds(words: { word: string; score: number }[]): Sounds | null {
  const long = words.map((w) => ({ ...w, word: plain(w.word) })).filter((w) => w.word.length >= 4);
  if (!long.length) return null;
  const score = Math.round(long.reduce((sum, w) => sum + w.score, 0) / long.length);
  if (score < NOT_A_MATCH) return null;
  const weak = new Map<string, number>();
  for (const { word, score: s } of long) {
    if (s < UNCLEAR) weak.set(word, Math.min(s, weak.get(word) ?? 100));
  }
  return { score, checked: long.length, weak: [...weak].map(([word, s]) => ({ word, score: s })) };
}

/** Unclear words from the whole talk, the least clear first. */
export function weakWords(all: (Sounds | null)[]): { word: string; score: number }[] {
  const lowest = new Map<string, number>();
  for (const { word, score } of all.flatMap((s) => s?.weak ?? [])) {
    lowest.set(word, Math.min(score, lowest.get(word) ?? 100));
  }
  return [...lowest].map(([word, score]) => ({ word, score })).sort((a, b) => a.score - b.score);
}

/** Fillers are left out, because the scorer listens for real words. */
export const withoutFillers = (text: string) =>
  text.replace(/\b(?:um|uh|mhmm|mm)\b[,.]?\s*/gi, "").trim();
