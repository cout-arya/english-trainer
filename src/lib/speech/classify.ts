import { wordKey, type Drill } from "@/lib/drills";
import type { Sound, Word } from "@/lib/words";

/** `unsure` is never counted as the learner's mistake. */
export type SoundResult = "clear" | "swapped" | "unsure";

/**
 * How strongly the scorer heard the expected sound and its rival, 0 to 100.
 * `null` means it could not find the sound at all.
 */
export type SoundScore = { expected: number; rival: number } | null;

/** The two scores must differ by this much before we trust the answer. */
export const DEFAULT_MARGIN = 15;

const IPA: Record<Sound, string> = { s: "s", sh: "ʃ" };

export type AzurePhoneme = {
  Phoneme: string;
  PronunciationAssessment?: {
    AccuracyScore?: number;
    NBestPhonemes?: { Phoneme: string; Score: number }[];
  };
};

export type AzureResult = {
  NBest?: { Words?: { Word: string; Phonemes?: AzurePhoneme[] }[] }[];
};

/** Pulls the S/SH evidence for `word` out of an Azure pronunciation result. */
export function readSoundScore(result: AzureResult, word: Word): SoundScore {
  const phonemes =
    result.NBest?.[0]?.Words?.flatMap((w) => w.Phonemes ?? []) ?? [];
  const matches = phonemes.filter((p) => p.Phoneme === IPA[word.sound]);
  return soundScoreOf(
    word.position === "start" ? matches[0] : matches.at(-1),
    word.sound,
  );
}

/**
 * Pulls the evidence for every S and SH in a phrase or sentence, one list per
 * word. A word that Azure skipped, or splits into different sounds than we
 * expect, gives `null` scores, so it can never become a false mistake.
 */
export function readDrillScores(result: AzureResult, drill: Drill): SoundScore[][] {
  const heard = result.NBest?.[0]?.Words ?? [];
  let from = 0;
  return drill.words.map((word) => {
    const at = heard.findIndex((w, i) => i >= from && wordKey(w.Word) === word.key);
    if (at < 0) return word.sounds.map(() => null);
    from = at + 1;
    const phonemes = (heard[at].Phonemes ?? []).filter((p) =>
      Object.values(IPA).includes(p.Phoneme),
    );
    const matches =
      phonemes.length === word.sounds.length &&
      phonemes.every((p, i) => p.Phoneme === IPA[word.sounds[i]]);
    return word.sounds.map((sound, i) =>
      matches ? soundScoreOf(phonemes[i], sound) : null,
    );
  });
}

function soundScoreOf(target: AzurePhoneme | undefined, wanted: Sound): SoundScore {
  const candidates = target?.PronunciationAssessment?.NBestPhonemes;
  if (!candidates?.length) return null;

  const scoreOf = (sound: Sound) =>
    candidates.find((c) => c.Phoneme === IPA[sound])?.Score ?? 0;
  const expected = scoreOf(wanted);
  const rival = scoreOf(wanted === "s" ? "sh" : "s");
  return expected === 0 && rival === 0 ? null : { expected, rival };
}

export function classify(
  score: SoundScore,
  margin: number = DEFAULT_MARGIN,
): SoundResult {
  if (!score) return "unsure";
  const gap = score.expected - score.rival;
  if (gap >= margin) return "clear";
  if (gap <= -margin) return "swapped";
  return "unsure";
}

/**
 * The result for a whole phrase. One swapped sound makes it a miss. Otherwise
 * any doubt makes it unsure, and the learner is asked to record again.
 */
export function overallResult(results: SoundResult[]): SoundResult {
  if (results.includes("swapped")) return "swapped";
  return results.length === 0 || results.includes("unsure") ? "unsure" : "clear";
}
