import { WORDS } from "@/lib/quests/words";
import { SET_SIZE } from "@/lib/quests/quests";
import { addDays, type Day } from "@/lib/review";
import { GAPS, ODDS, ORDERS, SLIPS, type Gap } from "./bank";
import { canFix, fixPuzzle, gapPuzzle, meaningPuzzle, oddPuzzle, orderPuzzle, sayPuzzle, type Fixable, type Puzzle } from "./puzzles";

export type Answer = { puzzleId: string; day: Day; right: boolean };

/** When a puzzle comes back. `due` is `null` once it is finished. */
export type Standing = { lastDay: Day; due: Day | null };

/** A miss returns the next day, then after 3 and 7 days once it is right. */
const GAPS_IN_DAYS = [3, 7];

/** Reads where every puzzle stands from all the answers given so far. */
export function readStandings(answers: Answer[]): Map<string, Standing> {
  const standings = new Map<string, Standing>();
  const passed = new Map<string, number>();
  for (const { puzzleId, day, right } of [...answers].sort((a, b) => a.day.localeCompare(b.day))) {
    if (!right) {
      passed.set(puzzleId, 0);
      standings.set(puzzleId, { lastDay: day, due: addDays(day, 1) });
      continue;
    }
    // A puzzle from the bank that was right the first time does not come back.
    const before = passed.get(puzzleId) ?? (isOwn(puzzleId) ? 0 : GAPS_IN_DAYS.length);
    const wait = GAPS_IN_DAYS[before];
    passed.set(puzzleId, before + 1);
    standings.set(puzzleId, { lastDay: day, due: wait ? addDays(day, wait) : null });
  }
  return standings;
}

/** Made for this learner. Their ids come from the database and are long. */
const isOwn = (puzzleId: string) => /^(?:fix|say|gap)-c\w{10,}$/.test(puzzleId);

export type Material = {
  /** The learner's own mistakes, newest first. */
  mistakes: Fixable[];
  /** Gap puzzles written for the learner, newest first. */
  gaps: Gap[];
  answers: Answer[];
};

/** Puzzles in the order they should be asked: due, never tried, waiting, finished. Not those of today. */
function inTurn(puzzles: Puzzle[], standings: Map<string, Standing>, today: Day): Puzzle[] {
  const rank = (id: string): [number, string] => {
    const standing = standings.get(id);
    if (!standing) return [1, ""];
    if (standing.due === null) return [3, standing.lastDay];
    return standing.due <= today ? [0, standing.due] : [2, standing.due];
  };
  return puzzles
    .filter(({ id }) => standings.get(id)?.lastDay !== today)
    .map((puzzle) => ({ puzzle, rank: rank(puzzle.id) }))
    .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1].localeCompare(b.rank[1]))
    .map(({ puzzle }) => puzzle);
}

/** Ready to be asked: due today, or never tried. */
const fresh = (puzzle: Puzzle, standings: Map<string, Standing>, today: Day) => {
  const standing = standings.get(puzzle.id);
  return !standing || (standing.due !== null && standing.due <= today);
};

/** The points that go wrong most often come first. */
function byHabit(mistakes: Fixable[]): Fixable[] {
  const key = (m: Fixable) => m.rule.toLowerCase();
  const counts = new Map<string, number>();
  for (const m of mistakes) counts.set(key(m), (counts.get(key(m)) ?? 0) + 1);
  return [...mistakes].sort((a, b) => counts.get(key(b))! - counts.get(key(a))!);
}

export type PuzzleSet = {
  puzzles: Puzzle[];
  /** Takes the place of the spoken puzzle when the learner cannot speak now. */
  spare: Puzzle | null;
};

/**
 * One set: fix a mistake, a word, a gap, word order, and one sentence to say
 * aloud. The learner's own mistakes come before the bank. `only` keeps to the
 * mistakes given, for practice right after a report.
 */
export function pickSet({ mistakes, gaps, answers }: Material, today: Day, only = false): PuzzleSet {
  const standings = readStandings(answers);
  const turn = (puzzles: Puzzle[]) => inTurn(puzzles, standings, today);
  const own = byHabit(mistakes.filter(canFix));
  /** Own puzzles that are ready, then the bank, then own ones that are waiting. */
  const ownFirst = (mine: Puzzle[], bank: Puzzle[]) => {
    const sorted = turn(mine);
    return [...sorted.filter((p) => fresh(p, standings, today)), ...turn(bank), ...sorted.filter((p) => !fresh(p, standings, today))];
  };

  const fixes = ownFirst(own.map((m) => fixPuzzle(m, true)), only ? [] : SLIPS.map((s) => fixPuzzle(s, false)));
  const sayAll = [...own.map((m) => sayPuzzle(m, true)), ...(only ? [] : SLIPS.map((s) => sayPuzzle(s, false)))];
  /** Saying the sentence that was just put right helps it stay. */
  const sayAfter = (fix?: Puzzle) => {
    const [ready, pair] = [turn(sayAll), sayAll.find((p) => p.id === fix?.id.replace("fix-", "say-"))];
    const due = ready.find((p) => standings.has(p.id) && fresh(p, standings, today));
    return due ?? (pair && ready.includes(pair) ? pair : ready[0]);
  };

  if (only) {
    const say = sayAfter(fixes[0]);
    return { puzzles: [...fixes.slice(0, SET_SIZE - (say ? 1 : 0)), ...(say ? [say] : [])], spare: null };
  }

  const gapList = ownFirst(gaps.map((g) => gapPuzzle(g, true)), GAPS.map((g) => gapPuzzle(g, false)));
  const words = turn(WORDS.flatMap((_, i) => [meaningPuzzle(i), ...(ODDS[i] ? [oddPuzzle(ODDS[i])] : [])]));
  const orders = turn(ORDERS.map(orderPuzzle));
  const puzzles = [fixes[0], words[0], gapList[0], orders[0], sayAfter(fixes[0])].filter(Boolean);
  // Another kind steps in when one has run out for today.
  const rest = [...gapList.slice(1), ...words.slice(1), ...orders.slice(1), ...fixes.slice(1)];
  while (puzzles.length < SET_SIZE && rest.length) puzzles.push(rest.shift()!);
  return { puzzles, spare: rest.find((p) => p.kind === "choice") ?? null };
}
