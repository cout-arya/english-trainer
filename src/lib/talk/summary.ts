import type { Level, Mistake } from "./report";

/** Longer sentences do not fit in a heading. */
const HEADLINE = 110;

/** The first thing that went well becomes the heading, and the rest goes below it. */
export function splitPraise(praise: string): { headline: string; rest: string } {
  const [, first = "", rest = ""] = /^([\s\S]+?[.!?])(?:\s+([\s\S]*))?$/.exec(praise.trim()) ?? [];
  return first && first.length <= HEADLINE ? { headline: first, rest } : { headline: "", rest: praise.trim() };
}

export type Habit = { rule: string; count: number; said: string; better: string; id: string };

/** The points that went wrong most often, each with one short example. */
export function habits(mistakes: Mistake[], count: number): Habit[] {
  const groups = [...Map.groupBy(mistakes, (m) => m.rule.toLowerCase() || "other")];
  return groups
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, count)
    .map(([rule, all]) => {
      const [shortest] = [...all].sort((a, b) => a.better.length - b.better.length);
      return { rule, count: all.length, said: shortest.said, better: shortest.better, id: shortest.id };
    });
}

/** Three dots say the same as the word beside them. */
export const DOTS: Record<Level, number> = { Strong: 3, "Getting there": 2, "Needs work": 1 };
