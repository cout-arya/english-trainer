/** One spoken word, with its start and end in seconds. */
export type SpokenWord = { word: string; start: number; end: number };

export type SpeechNumbers = {
  /** From the first word to the last, so silence at either end is left out. */
  speechMs: number;
  /** Words spoken, without fillers such as "um". */
  words: number;
  /** Silent gaps longer than one second. */
  longPauses: number;
  fillers: number;
  /** Words said twice in a row, as in "the the". */
  repeats: number;
};

const LONG_PAUSE_S = 1;
const HESITATIONS = new Set(["um", "uh", "mhmm", "mm", "hmm"]);
/** Words that are correct English when doubled. */
const MAY_DOUBLE = new Set(["that", "had", "very", "really", "no", "bye"]);

export const DEFAULT_FILLERS = ["basically", "actually", "you know"];

const plain = (word: string) => word.toLowerCase().replace(/[^a-z0-9']/g, "");

/** Counts pace, pauses, fillers and repeats. No AI is involved. */
export function measureSpeech(spoken: SpokenWord[], chosenFillers: string[]): SpeechNumbers {
  const said = spoken.map((w) => ({ ...w, word: plain(w.word) })).filter((w) => w.word);
  if (!said.length) return { speechMs: 0, words: 0, longPauses: 0, fillers: 0, repeats: 0 };

  let longPauses = 0;
  for (let i = 1; i < said.length; i++) {
    if (said[i].start - said[i - 1].end > LONG_PAUSE_S) longPauses++;
  }

  const words = said.map((w) => w.word).filter((w) => !HESITATIONS.has(w));
  let fillers = said.length - words.length;
  for (const filler of chosenFillers) {
    const parts = filler.split(" ").map(plain).filter(Boolean);
    if (!parts.length) continue;
    for (let i = 0; i + parts.length <= words.length; i++) {
      if (parts.every((part, k) => words[i + k] === part)) fillers++;
    }
  }

  const repeats = words.filter((w, i) => w === words[i - 1] && !MAY_DOUBLE.has(w)).length;
  const speechMs = Math.round((said.at(-1)!.end - said[0].start) * 1000);
  return { speechMs, words: words.length, longPauses, fillers, repeats };
}

export const perMinute = (count: number, speechMs: number) =>
  speechMs > 0 ? count / (speechMs / 60_000) : 0;
