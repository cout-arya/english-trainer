import { describe, expect, it } from "vitest";
import { classify, readSoundScore, type AzureResult } from "@/lib/speech/classify";
import { scoreGate, type Check } from "@/lib/speech/gate";
import { READING_ORDER, findWord } from "@/lib/words";

const phoneme = (name: string, candidates: [string, number][]) => ({
  Phoneme: name,
  PronunciationAssessment: {
    AccuracyScore: candidates.find(([p]) => p === name)?.[1] ?? 0,
    NBestPhonemes: candidates.map(([Phoneme, Score]) => ({ Phoneme, Score })),
  },
});
const azure = (...phonemes: ReturnType<typeof phoneme>[]): AzureResult => ({
  NBest: [{ Words: [{ Word: "x", Phonemes: phonemes }] }],
});

describe("word list", () => {
  it("has 30 different words, half with each sound", () => {
    expect(new Set(READING_ORDER.map((w) => w.id)).size).toBe(30);
    expect(READING_ORDER.filter((w) => w.sound === "s")).toHaveLength(15);
  });
  it("links every word to a twin with the other sound", () => {
    for (const word of READING_ORDER) {
      const twin = findWord(word.twin)!;
      expect(twin.twin).toBe(word.id);
      expect(twin.sound).not.toBe(word.sound);
    }
  });
});

describe("reading Azure results", () => {
  it("marks a well said S as clear", () => {
    const score = readSoundScore(azure(phoneme("s", [["s", 100], ["ʃ", 20]])), findWord("sip")!);
    expect(classify(score)).toBe("clear");
  });
  it("marks SH in place of S as swapped", () => {
    const score = readSoundScore(azure(phoneme("s", [["ʃ", 100], ["s", 12]])), findWord("sip")!);
    expect(classify(score)).toBe("swapped");
  });
  it("marks S in place of SH as swapped when SH is not a candidate", () => {
    const score = readSoundScore(azure(phoneme("ʃ", [["s", 100], ["z", 40]])), findWord("ship")!);
    expect(classify(score)).toBe("swapped");
  });
  it("is unsure when the two scores are close", () => {
    expect(classify({ expected: 60, rival: 52 })).toBe("unsure");
  });
  it("is unsure when neither sound was heard, or nothing came back", () => {
    const other = azure(phoneme("s", [["f", 90], ["θ", 70]]));
    expect(classify(readSoundScore(other, findWord("sip")!))).toBe("unsure");
    expect(classify(readSoundScore({}, findWord("sip")!))).toBe("unsure");
  });
  it("uses the last S for words that end with the sound", () => {
    const result = azure(phoneme("s", [["s", 100]]), phoneme("s", [["ʃ", 100]]));
    expect(classify(readSoundScore(result, findWord("mess")!))).toBe("swapped");
    expect(classify(readSoundScore(result, findWord("sip")!))).toBe("clear");
  });
});

describe("stage 0 gate", () => {
  const clear = (result: Check["result"]): Check => ({ expected: "s", heard: "s", result });
  const swap = (result: Check["result"]): Check => ({ expected: "s", heard: "sh", result });
  const many = (n: number, check: Check) => Array.from({ length: n }, () => check);

  it("passes at exactly 85% correct and 10% false alarms", () => {
    const report = scoreGate([
      ...many(9, clear("clear")), ...many(1, clear("swapped")),
      ...many(8, swap("swapped")), ...many(2, swap("unsure")),
    ]);
    expect(report).toMatchObject({ correct: 17, falseAlarms: 1, unsure: 2, passed: true });
  });
  it("fails on too many false alarms even when most checks are correct", () => {
    const report = scoreGate([
      ...many(8, clear("clear")), ...many(2, clear("swapped")), ...many(10, swap("swapped")),
    ]);
    expect(report.correctRate).toBe(0.9);
    expect(report.passed).toBe(false);
  });
  it("counts unsure as not correct", () => {
    expect(scoreGate(many(10, clear("unsure"))).passed).toBe(false);
  });
  it("does not pass with no data", () => {
    expect(scoreGate([]).passed).toBe(false);
  });
});
