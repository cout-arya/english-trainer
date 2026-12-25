import "server-only";
import { db } from "@/lib/db";
import type { Day } from "@/lib/review";

/** Days between two dates when the learner spoke in a talk or did a drill. */
export async function activeDays(userId: string, from: Day, to: Day): Promise<Set<Day>> {
  const range = { gte: from, lte: to };
  const [talks, drills] = await Promise.all([
    db().conversation.findMany({
      where: { userId, day: range, turns: { some: { speaker: "learner" } } },
      select: { day: true },
      distinct: ["day"],
    }),
    db().practiceDay.findMany({ where: { userId, day: range }, select: { day: true } }),
  ]);
  return new Set([...talks, ...drills].map(({ day }) => day));
}
