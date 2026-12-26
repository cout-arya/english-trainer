import "server-only";
import { db } from "@/lib/db";
import { dayFrom, dayNumber } from "@/lib/quests/days";
import { FIRST_QUEST_DAY } from "@/lib/quests/game";
import { emptyDay, isWordDay, practised, type DayFacts } from "@/lib/quests/quests";
import { wordFor, wordPattern } from "@/lib/quests/words";
import type { Day } from "@/lib/review";

type Spoken = Pick<DayFacts, "day" | "answers" | "speechMs" | "longestMs" | "interview" | "topics" | "usedWord">;

/** Days up to today that ask for a word, each with a pattern that finds it. */
function wordDays(from: Day, today: Day) {
  const first = Math.max(dayNumber(from), dayNumber(FIRST_QUEST_DAY));
  const days = Array.from({ length: Math.max(0, dayNumber(today) - first + 1) }, (_, i) => dayFrom(first + i)).filter(isWordDay);
  return { days, patterns: days.map((day) => wordPattern(wordFor(day))) };
}

/** What the learner did on each day of practice, oldest first. */
export async function readDays(userId: string, today: Day, from: Day = "2000-01-01"): Promise<DayFacts[]> {
  const range = { gte: from, lte: today };
  const { days, patterns } = wordDays(from, today);
  const [spoken, puzzles, drills] = await Promise.all([
    // Counted in the database, so that a long history stays quick to read.
    db().$queryRaw<Spoken[]>`
      WITH spoken AS (
        SELECT c."day", c."kind", c."topic", t."speechMs", t."text"
        FROM "turn" t JOIN "conversation" c ON c."id" = t."conversationId"
        WHERE c."userId" = ${userId} AND t."speaker" = 'learner'
        UNION ALL
        SELECT COALESCE(a."day", r."day"), 'interview', NULL, a."speechMs", a."transcript"
        FROM "attempt" a LEFT JOIN "round_set" r ON r."id" = a."roundsId"
        WHERE a."userId" = ${userId}
      )
      SELECT s."day",
        COUNT(*)::int AS "answers",
        SUM(s."speechMs")::float8 AS "speechMs",
        MAX(s."speechMs")::int AS "longestMs",
        (COUNT(*) FILTER (WHERE s."kind" = 'interview'))::int AS "interview",
        COALESCE(ARRAY_AGG(DISTINCT s."topic") FILTER (WHERE s."kind" = 'talk'), '{}') AS "topics",
        COALESCE(BOOL_OR(s."text" ~* w."pattern"), false) AS "usedWord"
      FROM spoken s LEFT JOIN UNNEST(${days}::text[], ${patterns}::text[]) AS w("day", "pattern") ON w."day" = s."day"
      WHERE s."day" >= ${from} AND s."day" <= ${today}
      GROUP BY s."day"`,
    db().puzzleAnswer.groupBy({ by: ["day"], where: { userId, day: range }, _count: true }),
    db().practiceDay.findMany({ where: { userId, day: range }, select: { day: true } }),
  ]);
  const facts = new Map<Day, DayFacts>();
  const on = (day: Day) => facts.get(day) ?? facts.set(day, emptyDay(day)).get(day)!;
  for (const row of spoken) Object.assign(on(row.day), row);
  for (const row of puzzles) on(row.day).puzzles = row._count;
  for (const row of drills) on(row.day).drilled = true;
  return [...facts.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/** Days between two dates when the learner spoke, finished a set of puzzles or did a drill. */
export const activeDays = async (userId: string, from: Day, to: Day): Promise<Set<Day>> =>
  new Set((await readDays(userId, to, from)).filter(practised).map((f) => f.day));
