import { mixUpRate } from "@/lib/review";
import type { SoundResult } from "@/lib/speech/classify";
import { perMinute, type SpeechNumbers } from "@/lib/speech/metrics";

export type BaselineStep =
  | { id: string; kind: "passage"; text: string }
  | { id: string; kind: "answer"; question: string };

const PASSAGE =
  "Last year I joined a small team that was building a website for a local shop. " +
  "Customers often left the site because the pages were slow. My task was to find the reason. " +
  "I checked the server first, and then I looked at the database. One search was reading every order in the table. " +
  "I added an index, tested the change with my team, and released it the same week. " +
  "After that, most pages opened in less than two seconds. The shop received more orders, " +
  "and I learned to measure a problem before I try to fix it.";

/** The same steps every time, so that two tests can be compared. */
export const BASELINE_STEPS: BaselineStep[] = [
  { id: "everyday", kind: "answer", question: "What do you usually do on a normal day?" },
  { id: "passage", kind: "passage", text: PASSAGE },
  { id: "answer-1", kind: "answer", question: "Tell me about yourself and the work you want to do." },
  { id: "answer-2", kind: "answer", question: "Tell me about a project you worked on. What was your part in it?" },
];

export const findStep = (id: string) => BASELINE_STEPS.find((step) => step.id === id);

/** Longest recording for each kind of step. The learner can stop earlier. */
export const STEP_MS = { passage: 90_000, answer: 120_000 };
export const THINKING_S = 20;
export const ANSWER_S = { min: 60, max: 90 };

export type BaselineAttempt = SpeechNumbers & {
  step: string;
  prompt: string;
  transcript: string;
  covered: boolean | null;
};

export type BaselineResult = {
  finishedAt: string;
  /** Only the first tests had S and SH phrases. The total is 0 for the others. */
  sounds: { swapped: number; total: number };
  activeDays: number;
  attempts: BaselineAttempt[];
};

export const isComplete = ({ covered, speechMs }: Pick<BaselineAttempt, "covered" | "speechMs">) =>
  covered === true && speechMs >= ANSWER_S.min * 1000 && speechMs <= ANSWER_S.max * 1000;

export type Measure = { id: string; name: string; value: string; target: string };

const round = (value: number) => Math.round(value * 10) / 10;

/** Words a minute over several recordings together. */
export function pace(attempts: BaselineAttempt[]): number {
  const sum = (key: "words" | "speechMs") => attempts.reduce((total, a) => total + a[key], 0);
  return Math.round(perMinute(sum("words"), sum("speechMs")));
}

/** Five speaking measures, each with its 8-week target. */
export function readMeasures(result: BaselineResult): Measure[] {
  const answers = result.attempts.filter((a) => a.covered !== null);
  const total = (pick: (a: BaselineAttempt) => number) => answers.reduce((sum, a) => sum + pick(a), 0);
  const speechMs = total((a) => a.speechMs);
  const pauses = round(perMinute(total((a) => a.longPauses), speechMs));
  const fillers = round(perMinute(total((a) => a.fillers), speechMs));
  const half = (value: number, unit: string) =>
    value > 0 ? `${round(value / 2)}${unit} or lower` : "Stay at 0";
  const speaking = pace(answers);
  const reading = pace(result.attempts.filter((a) => a.covered === null));
  const { swapped, total: heard } = result.sounds;
  const percent = Math.round((mixUpRate({ swapped, clear: heard - swapped }) ?? 0) * 100);
  return [
    { id: "pauses", name: "Long pauses", value: `${pauses} a minute`, target: half(pauses, " a minute") },
    { id: "fillers", name: "Fillers", value: `${fillers} a minute`, target: half(fillers, " a minute") },
    {
      id: "pace",
      name: "Speaking speed",
      value: `${speaking} words a minute`,
      // Halfway to the speed at which the learner can already read aloud.
      target: reading > speaking ? `${Math.round((speaking + reading) / 2)} words a minute` : "Keep it steady",
    },
    {
      id: "complete",
      name: "Complete answers",
      value: `${answers.filter(isComplete).length} of ${answers.length}`,
      target: "8 out of 10",
    },
    {
      id: "habit",
      name: "Practice habit",
      value: `${result.activeDays} ${result.activeDays === 1 ? "day" : "days"} in the last week`,
      target: "5 days a week",
    },
    ...(heard > 0
      ? [{
          id: "sounds",
          name: "S and SH mix-ups",
          value: `${percent}% (${swapped} of ${heard} sounds)`,
          target: half(percent, "%"),
        }]
      : []),
  ];
}

export const heardSounds = (sounds: Record<string, SoundResult[]>) => {
  const all = Object.values(sounds).flat();
  const swapped = all.filter((s) => s === "swapped").length;
  return { swapped, total: swapped + all.filter((s) => s === "clear").length };
};
