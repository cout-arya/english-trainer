import { describe, expect, it } from "vitest";
import { DRILLS, findDrill } from "@/lib/drills";
import { classify, overallResult, readDrillScores, type AzureResult } from "@/lib/speech/classify";
import { findWord } from "@/lib/words";

const sound = (name: string, score = 95, rival = 5) => ({
  Phoneme: name,
  PronunciationAssessment: {
    NBestPhonemes: [
      { Phoneme: name, Score: score },
      { Phoneme: name === "s" ? "ʃ" : "s", Score: rival },
    ],
  },
});
const result = (...words: [string, ReturnType<typeof sound>[]][]): AzureResult => ({
  NBest: [{ Words: words.map(([Word, Phonemes]) => ({ Word, Phonemes })) }],
});
const drill = findDrill("phrase-a-system-shutdown")!;
const outcomes = (azure: AzureResult) => readDrillScores(azure, drill).map((w) => w.map((s) => classify(s)));

describe("drill list", () => {
  it("has 24 phrases, then 12 sentences, with ids no word uses", () => {
    expect(DRILLS.map((d) => d.level)).toEqual([...Array(24).fill("phrase"), ...Array(12).fill("sentence")]);
    expect(new Set(DRILLS.map((d) => d.id)).size).toBe(36);
    expect(DRILLS.some((d) => findWord(d.id))).toBe(false);
  });
  it("trains both sounds in every phrase and leaves no marks in the text", () => {
    for (const { words, text, level } of DRILLS) {
      const sounds = new Set(words.flatMap((w) => w.sounds));
      expect(sounds.has("s"), text).toBe(true);
      if (level === "phrase") expect(sounds.size, text).toBe(2);
      expect(words.map((w) => w.pieces.map((p) => p.text).join("")).join(" ")).toBe(text);
      expect(text).not.toMatch(/[{}[\]]/);
    }
  });
});

describe("scoring a phrase", () => {
  it("reads every S and SH, word by word", () => {
    const azure = result(["a", []], ["system", [sound("s"), sound("ɪ"), sound("s")]], ["shutdown", [sound("ʃ", 8, 96)]]);
    expect(outcomes(azure)).toEqual([[], ["clear", "clear"], ["swapped"]]);
  });
  it("is unsure about a missing word but still scores the rest", () => {
    expect(outcomes(result(["shutdown", [sound("ʃ")]]))).toEqual([[], ["unsure", "unsure"], ["clear"]]);
  });
  it("is unsure when Azure expects different sounds from ours", () => {
    const azure = result(["a", []], ["system", [sound("s")]], ["shutdown", [sound("ʃ")]]);
    expect(outcomes(azure)).toEqual([[], ["unsure", "unsure"], ["clear"]]);
  });
  it("is unsure when no speech was found", () => {
    expect(outcomes({})).toEqual([[], ["unsure", "unsure"], ["unsure"]]);
  });
});

describe("result for a whole phrase", () => {
  it("puts a swap before doubt, and doubt before clear", () => {
    expect(overallResult(["clear", "unsure", "swapped"])).toBe("swapped");
    expect(overallResult(["clear", "unsure"])).toBe("unsure");
    expect(overallResult(["clear", "clear"])).toBe("clear");
    expect(overallResult([])).toBe("unsure");
  });
});
