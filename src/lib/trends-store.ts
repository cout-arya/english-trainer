import "server-only";
import { db } from "@/lib/db";
import { findType } from "@/lib/interview/plan";
import { findTopic, TOPICS } from "@/lib/talk/topics";
import type { Spoken } from "./trends";

/** More would crowd the charts. */
const SHOWN = 20;
/** Too short to say anything about how someone speaks. */
const MIN_MS = 15_000;

type Row = Omit<Spoken, "name"> & { kind: string; topic: string };

/** The last talks and interviews with their numbers, oldest first. */
export async function readSpoken(userId: string): Promise<Spoken[]> {
  // Added up in the database, so the words themselves are not read.
  const rows = await db().$queryRaw<Row[]>`
    SELECT c."id", c."day", c."kind", c."topic",
      SUM(t."speechMs")::float8 AS "speechMs", SUM(t."words")::int AS "words", SUM(t."longPauses")::int AS "longPauses",
      SUM(t."fillers")::int AS "fillers", SUM(t."repeats")::int AS "repeats",
      CASE WHEN c."report" IS NULL THEN NULL
        ELSE (SELECT COUNT(*)::int FROM "correction" m WHERE m."conversationId" = c."id") END AS "mistakes"
    FROM "conversation" c JOIN "turn" t ON t."conversationId" = c."id" AND t."speaker" = 'learner'
    WHERE c."userId" = ${userId}
    GROUP BY c."id"
    HAVING SUM(t."speechMs") >= ${MIN_MS}
    ORDER BY c."startedAt" DESC
    LIMIT ${SHOWN}`;
  return rows.reverse().map(({ kind, topic, ...row }) => ({
    ...row,
    name: kind === "interview" ? `Interview: ${findType(topic).name}` : (findTopic(topic) ?? TOPICS[0]).name,
  }));
}

/** The answers of the first finished baseline test, counted as one. */
export async function readStart(userId: string): Promise<Spoken | null> {
  const first = await db().baseline.findFirst({
    where: { userId, finishedAt: { not: null } },
    orderBy: { finishedAt: "asc" },
    include: { attempts: { where: { covered: { not: null } } } },
  });
  if (!first?.attempts.length) return null;
  const sum = (key: "speechMs" | "words" | "longPauses" | "fillers" | "repeats") => first.attempts.reduce((total, a) => total + a[key], 0);
  return {
    id: first.id, day: first.finishedAt!.toISOString().slice(0, 10), name: "Baseline test", mistakes: null,
    speechMs: sum("speechMs"), words: sum("words"), longPauses: sum("longPauses"), fillers: sum("fillers"), repeats: sum("repeats"),
  };
}
