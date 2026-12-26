import type { Day } from "@/lib/review";
import { perMinute, type SpeechNumbers } from "@/lib/speech/metrics";

/** The speech of one talk, interview or starting test. */
export type Spoken = SpeechNumbers & {
  id: string;
  day: Day;
  name: string;
  /** Mistakes in its report. `null` without a report. */
  mistakes: number | null;
};

export type MeasureId = "pauses" | "fillers" | "speed" | "mistakes";

type Measure = {
  id: MeasureId;
  name: string;
  unit: string;
  /** The range to aim for. */
  low: number;
  high: number;
  aim: string;
  read: (s: Omit<Spoken, "id" | "day" | "name">) => number | null;
  /** What helps most. */
  advice: string;
  href: string;
  action: string;
};

const round = (value: number) => Math.round(value * 10) / 10;

export const MEASURES: Measure[] = [
  {
    id: "pauses", name: "Long pauses", unit: "a minute", low: 0, high: 3, aim: "3 or fewer",
    read: (s) => round(perMinute(s.longPauses, s.speechMs)),
    advice: "Give the same answer three times. The words come faster each time, so there is less to search for.",
    href: "/rounds", action: "Do three rounds",
  },
  {
    id: "fillers", name: "Fillers and repeated words", unit: "a minute", low: 0, high: 3, aim: "3 or fewer",
    read: (s) => round(perMinute(s.fillers + s.repeats, s.speechMs)),
    advice: "Stop for a moment instead of saying “um”. A short silence sounds calm.",
    href: "/rounds", action: "Do three rounds",
  },
  {
    id: "speed", name: "Speaking speed", unit: "words a minute", low: 100, high: 170, aim: "100 to 170",
    read: (s) => Math.round(perMinute(s.words, s.speechMs)),
    advice: "Talk about something easy for a few minutes every day. Speed comes from comfort.",
    href: "/talk", action: "Start a talk",
  },
  {
    id: "mistakes", name: "Mistakes", unit: "in 100 words", low: 0, high: 3, aim: "3 or fewer",
    read: (s) => (s.mistakes === null || !s.words ? null : round((s.mistakes / s.words) * 100)),
    advice: "Practise the ones you make most. They become puzzles that come back until they are easy.",
    href: "/puzzles", action: "Start puzzles",
  },
];

export type Point = { id: string; day: Day; name: string; value: number };

export type Trend = Omit<Measure, "read"> & {
  /** Oldest first. */
  points: Point[];
  start: number | null;
  now: number | null;
  /** 0 when the aim is reached. Larger is further away. */
  distance: number;
  change: "better" | "same" | "worse" | null;
};

/** Several talks counted as one, so that a short one does not weigh too much. */
function together(all: Spoken[]): Omit<Spoken, "id" | "day" | "name"> | null {
  if (!all.length) return null;
  const sum = (key: keyof SpeechNumbers) => all.reduce((total, s) => total + s[key], 0);
  const withReport = all.filter((s) => s.mistakes !== null);
  return {
    speechMs: sum("speechMs"), words: sum("words"), longPauses: sum("longPauses"), fillers: sum("fillers"), repeats: sum("repeats"),
    mistakes: withReport.length === all.length ? all.reduce((total, s) => total + s.mistakes!, 0) : null,
  };
}

const RECENT = 3;

const distanceFrom = ({ low, high }: Pick<Measure, "low" | "high">, value: number) =>
  value > high ? (value - high) / high : value < low ? (low - value) / low : 0;

/**
 * Compares the last three talks with the start: the first test, or the first
 * talk without one. `spoken` is oldest first.
 */
export function readTrends(spoken: Spoken[], baseline: Spoken | null): Trend[] {
  return MEASURES.map(({ read, ...measure }) => {
    const known = spoken.filter((s) => read(s) !== null);
    const first = baseline && read(baseline) !== null ? baseline : known.length > 1 ? known[0] : null;
    const latest = together(known.slice(-RECENT));
    const start = first && read(first);
    const now = latest && read(latest);
    const distance = now === null ? 0 : distanceFrom(measure, now);
    const before = start === null ? null : distanceFrom(measure, start);
    return {
      ...measure,
      points: known.map((s) => ({ id: s.id, day: s.day, name: s.name, value: read(s)! })),
      start,
      now,
      distance,
      change: before === null || now === null ? null : Math.abs(before - distance) < 0.05 ? "same" : distance < before ? "better" : "worse",
    };
  });
}

/** The measure that is furthest from its aim, or `null` when all are reached. */
export const workOnNext = (trends: Trend[]): Trend | null => {
  const [worst] = [...trends].sort((a, b) => b.distance - a.distance);
  return worst && worst.distance > 0 ? worst : null;
};
