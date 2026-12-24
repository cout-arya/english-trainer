import type { Sound } from "@/lib/words";
import type { SoundResult } from "./classify";

/** Limits agreed in the build plan, stage 0. */
export const GATE = { minCorrect: 0.85, maxFalseAlarms: 0.1 };

export type Check = {
  /** The sound in the word the scorer was told to expect. */
  expected: Sound;
  /** The sound a listener heard in the recording. */
  heard: Sound;
  result: SoundResult;
};

export type GateReport = {
  total: number;
  correct: number;
  unsure: number;
  /** Clear speech marked as swapped. */
  falseAlarms: number;
  clearSpeech: number;
  /** Swapped speech marked as clear. */
  missedSwaps: number;
  correctRate: number;
  falseAlarmRate: number;
  passed: boolean;
};

/** Unsure results count against "correct", so the gate is strict. */
export function scoreGate(checks: Check[]): GateReport {
  let correct = 0;
  let unsure = 0;
  let falseAlarms = 0;
  let clearSpeech = 0;
  let missedSwaps = 0;

  for (const check of checks) {
    const truth: SoundResult =
      check.heard === check.expected ? "clear" : "swapped";
    if (truth === "clear") clearSpeech++;
    if (check.result === truth) correct++;
    else if (check.result === "unsure") unsure++;
    else if (truth === "clear") falseAlarms++;
    else missedSwaps++;
  }

  const total = checks.length;
  const correctRate = total ? correct / total : 0;
  const falseAlarmRate = clearSpeech ? falseAlarms / clearSpeech : 0;
  return {
    total,
    correct,
    unsure,
    falseAlarms,
    clearSpeech,
    missedSwaps,
    correctRate,
    falseAlarmRate,
    passed:
      total > 0 &&
      correctRate >= GATE.minCorrect &&
      falseAlarmRate <= GATE.maxFalseAlarms,
  };
}
