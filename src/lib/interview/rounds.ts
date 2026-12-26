import { perMinute, type SpeechNumbers } from "@/lib/speech/metrics";

/**
 * The same answer three times, each time faster. In a study by de Jong and
 * Perfetti (2011), only repeating the same speech led to lasting fluency.
 */
export const ROUNDS = [
  { step: "1", limitMs: 120_000, name: "2 minutes" },
  { step: "2", limitMs: 90_000, name: "90 seconds" },
  { step: "3", limitMs: 60_000, name: "60 seconds" },
];

const round = (value: number) => Math.round(value * 10) / 10;

export type Row = { name: string; values: string[] };

/** Numbers of several answers side by side. */
export function compareNumbers(answers: SpeechNumbers[]): Row[] {
  const row = (name: string, value: (a: SpeechNumbers) => string) => ({ name, values: answers.map(value) });
  return [
    row("Length", (a) => `${Math.round(a.speechMs / 1000)} seconds`),
    row("Speaking speed", (a) => `${Math.round(perMinute(a.words, a.speechMs))} words a minute`),
    row("Long pauses", (a) => `${round(perMinute(a.longPauses, a.speechMs))} a minute`),
    row("Fillers and repeated words", (a) => `${round(perMinute(a.fillers + a.repeats, a.speechMs))} a minute`),
  ];
}

/** One plain sentence about what changed from the first round to the last. */
export function roundsResult(answers: SpeechNumbers[]): string {
  const [first, last] = [answers[0], answers.at(-1)!];
  const speed = (a: SpeechNumbers) => perMinute(a.words, a.speechMs);
  const faster = speed(last) >= speed(first) * 1.05;
  const smoother = perMinute(last.longPauses, last.speechMs) < perMinute(first.longPauses, first.speechMs);
  if (faster && smoother) return "You spoke faster and paused less by the last round.";
  if (faster) return "You spoke faster by the last round.";
  if (smoother) return "You paused less by the last round.";
  return "Your speed and pauses stayed about the same. Try the same question again tomorrow.";
}
