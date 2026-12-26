import type { Covered, InterviewReview } from "@/lib/interview/plan";
import { plainText } from "@/lib/questions";
import { perMinute } from "@/lib/speech/metrics";

export const KINDS = ["grammar", "vocabulary", "sentence"] as const;
export type Kind = (typeof KINDS)[number];

export type Mistake = {
  id: string;
  turnId: string | null;
  kind: Kind;
  /** The point to learn, such as "a or an". */
  rule: string;
  said: string;
  better: string;
  reason: string;
};

/** How clearly the words of one answer were said. */
export type Sounds = {
  /** Average for the answer, 0 to 100. */
  score: number;
  /** Number of words that were checked. */
  checked: number;
  weak: { word: string; score: number }[];
};

export type ReportText = {
  /** Each answer as a fluent speaker would say it, by turn id. */
  natural: Record<string, string>;
  /** Words used again and again, with others to try. */
  swaps: { word: string; count: number; instead: string[] }[];
  /** Feedback on the answers themselves. Only for interviews. */
  interview?: InterviewReview;
};

export type Lesson = {
  parts: { title: string; text: string }[];
  /** How to say each unclear word. */
  sounds: { word: string; like: string; tip: string }[];
};

export type SpokenAnswer = {
  speechMs: number;
  words: number;
  longPauses: number;
  fillers: number;
  repeats: number;
  sounds: Sounds | null;
};

export type Level = "Strong" | "Getting there" | "Needs work";
export type Area = { id: "answers" | "grammar" | "vocabulary" | "pronunciation" | "confidence"; name: string; level: Level | null; detail: string };

const level = (value: number, strong: number, fair: number): Level =>
  value <= strong ? "Strong" : value <= fair ? "Getting there" : "Needs work";

const some = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const round = (value: number) => Math.round(value * 10) / 10;

export type ConfidenceCheck = { name: string; good: boolean; said: string; aim: string };

/**
 * Four things in the voice that listeners take as confidence. They are counted
 * from the recording, so nobody guesses how the learner felt. `main` holds the
 * main answers of an interview, which should be longer than those in a talk.
 */
export function confidenceChecks(answers: SpokenAnswer[], main?: Pick<SpokenAnswer, "speechMs">[]): ConfidenceCheck[] {
  const sum = (key: "speechMs" | "words" | "longPauses" | "fillers" | "repeats") =>
    answers.reduce((total, a) => total + a[key], 0);
  const speechMs = sum("speechMs");
  const pauses = round(perMinute(sum("longPauses"), speechMs));
  const extra = round(perMinute(sum("fillers") + sum("repeats"), speechMs));
  const speed = Math.round(perMinute(sum("words"), speechMs));
  const timed = main ?? answers;
  const length = Math.round(timed.reduce((total, a) => total + a.speechMs, 0) / 1000 / Math.max(1, timed.length));
  return [
    { name: "Long pauses", good: pauses <= 3, said: `${pauses} a minute`, aim: "3 a minute or fewer" },
    { name: "Fillers and repeated words", good: extra <= 3, said: `${extra} a minute`, aim: "3 a minute or fewer" },
    { name: "Speaking speed", good: speed >= 100 && speed <= 170, said: `${speed} words a minute`, aim: "100 to 170 words a minute" },
    main
      ? { name: "Length of main answers", good: length >= 45 && length <= 105, said: `${length} seconds on average`, aim: "about 60 to 90 seconds" }
      : { name: "Answer length", good: length >= 12, said: `${length} seconds on average`, aim: "12 seconds or more" },
  ];
}

/**
 * The areas of the report. The levels are counted from what was found, so the
 * same talk always gets the same result. Interviews have one more area.
 */
export function readAreas(
  answers: SpokenAnswer[],
  mistakes: Pick<Mistake, "kind">[],
  interview?: { covered: Covered[]; main: Pick<SpokenAnswer, "speechMs">[] },
): Area[] {
  const words = answers.reduce((total, a) => total + a.words, 0);
  const per100 = (count: number) => (words ? (count / words) * 100 : 0);
  const vocabulary = mistakes.filter((m) => m.kind === "vocabulary").length;
  const grammar = mistakes.length - vocabulary;

  const checked = answers.flatMap((a) => (a.sounds ? [a.sounds] : []));
  const heard = checked.reduce((total, s) => total + s.checked, 0);
  const weak = checked.reduce((total, s) => total + s.weak.length, 0);

  const checks = confidenceChecks(answers, interview?.main);
  const good = checks.filter((c) => c.good).length;
  const covered = interview?.covered ?? [];
  const full = covered.filter((c) => c === "fully").length;
  const share = (full + covered.filter((c) => c === "partly").length / 2) / Math.max(1, covered.length);
  return [
    ...(covered.length
      ? [{
          id: "answers" as const,
          name: "Your answers",
          level: level(1 - share, 0.2, 0.5),
          detail: `${full} of ${some(covered.length, "question")} answered fully`,
        }]
      : []),
    { id: "grammar", name: "Grammar and sentences", level: level(per100(grammar), 2, 6), detail: `${some(grammar, "mistake")} in ${some(words, "word")}` },
    { id: "vocabulary", name: "Vocabulary", level: level(per100(vocabulary), 1, 3), detail: vocabulary ? `${some(vocabulary, "word or phrase", "words or phrases")} to change` : "No wrong words found" },
    {
      id: "pronunciation",
      name: "Pronunciation",
      level: heard ? level((weak / heard) * 100, 1, 5) : null,
      detail: heard ? `${some(weak, "unclear word")} out of ${heard} checked` : "Not checked this time",
    },
    {
      id: "confidence",
      name: "Fluency and confidence",
      level: good === checks.length ? "Strong" : good >= 2 ? "Getting there" : "Needs work",
      detail: `${good} of ${checks.length} signs of confident speaking`,
    },
  ];
}

export type Piece = { text: string; mistake?: number };

/**
 * Splits an answer so that each mistake can be marked where it was said. Each
 * number is the mistake's place in `mistakes`. Overlapping ones are not marked.
 */
export function markMistakes(text: string, mistakes: Pick<Mistake, "said">[]): Piece[] {
  const tokens = [...text.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({
    word: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length,
  }));
  const used = new Set<number>();
  const found: { start: number; end: number; mistake: number }[] = [];
  mistakes.forEach(({ said }, mistake) => {
    const words = plainText(said).split(" ");
    for (let i = 0; i + words.length <= tokens.length; i++) {
      const places = words.map((_, k) => i + k);
      if (!words.every((w, k) => tokens[i + k].word === w) || places.some((p) => used.has(p))) continue;
      places.forEach((p) => used.add(p));
      found.push({ start: tokens[i].start, end: tokens[i + words.length - 1].end, mistake });
      return;
    }
  });
  const pieces: Piece[] = [];
  let at = 0;
  for (const { start, end, mistake } of found.sort((a, b) => a.start - b.start)) {
    if (start > at) pieces.push({ text: text.slice(at, start) });
    pieces.push({ text: text.slice(start, end), mistake });
    at = end;
  }
  if (at < text.length) pieces.push({ text: text.slice(at) });
  return pieces;
}

const COMMON = new Set(
  "about after again also always because before being could does doing down each even every from have having here home into itself just know like made make making many more most much myself never okay only other over people really same should some something such than that their them then there these they thing things think this those time today very want well were what when where which while will with would your yours yeah".split(" "),
);

/** Words of four letters or more that were said at least three times. */
export function overused(lines: string[]): { word: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const word of lines.flatMap((line) => plainText(line).split(" "))) {
    if (word.length >= 4 && !COMMON.has(word) && !/\d/.test(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts]
    .filter(([, count]) => count >= 3)
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
}
