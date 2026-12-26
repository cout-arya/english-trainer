import "server-only";
import { geminiConnected } from "@/lib/ai/gemini";
import { writePuzzles } from "@/lib/ai/write-puzzles";
import { db } from "@/lib/db";
import { WORDS } from "@/lib/quests/words";
import type { Day } from "@/lib/review";
import { transcribe } from "@/lib/speech/deepgram";
import { NothingHeard } from "@/lib/speech/nothing-heard";
import { GAPS, ODDS, ORDERS, SLIPS, type Gap } from "./bank";
import { pickSet, readStandings, type PuzzleSet } from "./pick";
import {
  canFix, fixPuzzle, gapPuzzle, heardRight, isRight, meaningPuzzle, oddPuzzle, orderPuzzle, sayPuzzle,
  type Fixable, type Puzzle,
} from "./puzzles";

/** Enough to choose from. Older mistakes give way to newer ones. */
const MISTAKES_USED = 200;

const fixable = { id: true, rule: true, said: true, better: true, reason: true } as const;

/** Puzzles for now. With a `talkId`, only from the mistakes in that talk or interview. */
export async function openSet(userId: string, today: Day, talkId?: string): Promise<PuzzleSet> {
  const [mistakes, gaps, answers] = await Promise.all([
    db().correction.findMany({
      where: { userId, conversationId: talkId },
      orderBy: [{ createdAt: "desc" }, { position: "asc" }],
      take: MISTAKES_USED,
      select: fixable,
    }),
    talkId ? [] : db().puzzle.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: MISTAKES_USED }),
    db().puzzleAnswer.findMany({ where: { userId }, select: { puzzleId: true, day: true, right: true } }),
  ]);
  return pickSet({ mistakes, gaps, answers }, today, Boolean(talkId));
}

/** Finds one puzzle by its id, from the bank or made for this learner. */
export async function findPuzzle(userId: string, puzzleId: string): Promise<Puzzle | null> {
  const [, type, id] = /^(fix|say|gap|order|odd|word)-(\w{1,40})$/.exec(puzzleId) ?? [];
  if (!type) return null;
  if (type === "fix" || type === "say") {
    const build = type === "fix" ? fixPuzzle : sayPuzzle;
    const slip = SLIPS.find((s) => s.id === id);
    if (slip) return build(slip, false);
    const own: Fixable | null = await db().correction.findFirst({ where: { id, userId }, select: fixable });
    return own && canFix(own) ? build(own, true) : null;
  }
  if (type === "gap") {
    const known = GAPS.find((g) => g.id === id);
    if (known) return gapPuzzle(known, false);
    const own: Gap | null = await db().puzzle.findFirst({ where: { id, userId } });
    return own && gapPuzzle(own, true);
  }
  if (type === "order") return orNull(ORDERS.find((o) => o.id === id), orderPuzzle);
  if (type === "odd") return orNull(ODDS.find((o) => o.id === id), oddPuzzle);
  const at = WORDS.findIndex((w) => w.word === id);
  return at < 0 ? null : meaningPuzzle(at);
}

const orNull = <T>(found: T | undefined, build: (from: T) => Puzzle) => (found ? build(found) : null);

/** Saves the first answer of the day. A second one changes nothing. */
const save = (userId: string, puzzleId: string, day: Day, right: boolean) =>
  db().puzzleAnswer.createMany({ data: { userId, puzzleId, day, right }, skipDuplicates: true });

/** Marks an answer given by tiles or by choice. An empty one means "show me". */
export async function answerPuzzle(userId: string, puzzleId: string, day: Day, answer: string): Promise<{ right: boolean } | null> {
  const puzzle = await findPuzzle(userId, puzzleId);
  if (!puzzle) return null;
  // What was spoken is marked from the recording, never from text.
  const right = puzzle.kind !== "say" && isRight(puzzle, answer);
  await save(userId, puzzleId, day, right);
  return { right };
}

/** Listens to a spoken answer. A miss is not saved, because the learner can try again. */
export async function sayAnswer(
  userId: string,
  puzzleId: string,
  day: Day,
  speech: ArrayBuffer,
): Promise<{ right: boolean; heard: string } | null> {
  const [puzzle, { transcript }] = await Promise.all([findPuzzle(userId, puzzleId), transcribe(speech)]);
  if (puzzle?.kind !== "say") return null;
  if (!transcript.trim()) throw new NothingHeard("I didn't hear any words. Move closer to the microphone and try again.");
  const right = heardRight(puzzle, transcript);
  if (right) await save(userId, puzzleId, day, true);
  return { right, heard: transcript };
}

/** Mistakes turned into new puzzles at one time. */
const AT_ONCE = 6;
/** No more are written while this many are still waiting to be tried. */
const ENOUGH = 10;

/**
 * Writes new puzzles about mistakes that have none yet. Nobody waits for this,
 * so a problem is only logged, and the mistakes are tried again later.
 */
export async function makePuzzles(userId: string): Promise<number> {
  if (!geminiConnected()) return 0;
  const [mistakes, made, answers] = await Promise.all([
    db().correction.findMany({
      where: { userId, puzzledAt: null },
      orderBy: [{ createdAt: "desc" }, { position: "asc" }],
      take: AT_ONCE,
      select: { id: true },
    }),
    db().puzzle.findMany({ where: { userId }, select: { id: true } }),
    db().puzzleAnswer.findMany({ where: { userId, puzzleId: { startsWith: "gap-c" } } }),
  ]);
  const tried = readStandings(answers);
  if (!mistakes.length || made.filter((p) => !tried.has(`gap-${p.id}`)).length >= ENOUGH) return 0;

  // Marked first, so that two visits at the same moment do not write them twice.
  const mine = await db().correction.updateManyAndReturn({
    where: { id: { in: mistakes.map((m) => m.id) }, puzzledAt: null },
    data: { puzzledAt: new Date() },
    select: fixable,
  });
  if (!mine.length) return 0;
  try {
    const puzzles = await writePuzzles(mine);
    const { count } = await db().puzzle.createMany({
      data: puzzles.map(({ mistake, ...puzzle }) => ({ ...puzzle, userId, correctionId: mine[mistake].id, rule: mine[mistake].rule })),
    });
    return count;
  } catch (error) {
    console.error("Writing puzzles failed:", String(error));
    await db().correction.updateMany({ where: { id: { in: mine.map((m) => m.id) } }, data: { puzzledAt: null } });
    return 0;
  }
}
