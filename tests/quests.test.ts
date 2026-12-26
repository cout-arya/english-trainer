import { describe, expect, it } from "vitest";
import { wellMade } from "@/lib/ai/write-puzzles";
import { GAPS, NOTHING, ODDS, ORDERS, SLIPS } from "@/lib/puzzles/bank";
import { pickSet, readStandings, type Material } from "@/lib/puzzles/pick";
import {
  bareText, canFix, fixPuzzle, gapPuzzle, heardRight, isRight, meaningPuzzle, oddPuzzle, orderPuzzle, sayPuzzle, sentenceOf,
  type Fixable,
} from "@/lib/puzzles/puzzles";
import { BADGES, nextBadges, readBadges } from "@/lib/quests/badges";
import { dayFrom, dayIn, dayNumber, weekNumber } from "@/lib/quests/days";
import { levelFor, pointsOf, readGame, readStreak } from "@/lib/quests/game";
import { challengeFor, emptyDay, isWordDay, questsFor, type DayFacts } from "@/lib/quests/quests";
import { WORDS, wordFor } from "@/lib/quests/words";
import { addDays } from "@/lib/review";

const TODAY = "2027-01-20";
const MINUTE = 60_000;
const ago = (days: number) => addDays(TODAY, -days);
const spoke = (day: string, over: Partial<DayFacts> = {}): DayFacts => ({ ...emptyDay(day), answers: 1, speechMs: MINUTE, ...over });
const sorted = (text: string) => bareText(text).split(" ").sort();

describe("the puzzle bank", () => {
  it("has gap puzzles with one gap and one right choice", () => {
    for (const gap of GAPS) {
      expect(gap.text.split("___"), gap.text).toHaveLength(2);
      expect(new Set([gap.answer, ...gap.wrong]).size, gap.text).toBe(3);
      const puzzle = gapPuzzle(gap, false);
      expect(puzzle.options.filter((o) => isRight(puzzle, o)), gap.text).toEqual([gap.answer]);
      expect(sentenceOf(puzzle)).not.toMatch(/_|\s{2}|no word/);
    }
  });

  it("has mistakes that can be fixed by tiles and by voice", () => {
    for (const slip of SLIPS) {
      expect(canFix(slip), slip.said).toBe(true);
      const puzzle = fixPuzzle(slip, false);
      const tiles = puzzle.tiles.map((t) => t.toLowerCase());
      for (const answer of [slip.better, ...(slip.also ?? [])]) {
        expect(isRight(puzzle, answer), answer).toBe(true);
        expect(heardRight(sayPuzzle(slip, false), `Um, ${answer}.`), answer).toBe(true);
      }
      for (const word of sorted(slip.better)) expect(tiles, slip.better).toContain(word);
      expect(tiles.length, slip.better).toBeGreaterThan(sorted(slip.better).length);
      expect(isRight(puzzle, slip.said), slip.said).toBe(false);
      expect(heardRight(sayPuzzle(slip, false), slip.said), slip.said).toBe(false);
    }
  });

  it("has sentences whose other orders use the same words", () => {
    for (const order of ORDERS) {
      const puzzle = orderPuzzle(order);
      expect(sorted(puzzle.tiles.join(" ")), order.sentence).toEqual(sorted(order.sentence));
      expect(isRight(puzzle, puzzle.tiles.join(" ")), `${order.sentence} is not mixed up`).toBe(false);
      for (const other of order.also ?? []) expect(sorted(other), other).toEqual(sorted(order.sentence));
    }
  });

  it("has words with clear and different meanings", () => {
    expect(new Set(WORDS.map((w) => w.word)).size).toBe(WORDS.length);
    expect(new Set(WORDS.map((w) => w.meaning)).size).toBe(WORDS.length);
    WORDS.forEach((word, i) => {
      expect(word.forms.some((f) => bareText(word.example).split(" ").includes(f)), word.example).toBe(true);
      expect(new Set(meaningPuzzle(i).options).size).toBe(3);
    });
    for (const odd of ODDS) {
      expect(new Set(oddPuzzle(odd).options).size, odd.answer).toBe(4);
      expect(oddPuzzle(odd).options).toContain(odd.answer);
    }
  });

  it("gives every puzzle its own id", () => {
    const ids = [GAPS, SLIPS, ORDERS, ODDS].map((bank) => bank.map((p) => p.id));
    for (const bank of ids) expect(new Set(bank).size).toBe(bank.length);
  });
});

describe("building puzzles", () => {
  const mistake: Fixable = { id: "cabcdefghijkl", rule: "past tense", said: "I go to college yesterday", better: "I went to college yesterday", reason: "It is over." };

  it("offers the wrong word and hides which word comes first", () => {
    const { tiles } = fixPuzzle({ ...mistake, said: "My friend go home", better: "My friend went home." }, true);
    expect([...tiles].sort()).toEqual(["friend", "go", "home", "my", "went"]);
    expect(fixPuzzle(mistake, true).tiles).toContain("I");
    expect(fixPuzzle(mistake, true).tiles).toEqual(fixPuzzle(mistake, true).tiles);
  });

  it("leaves out mistakes that are too long, unclear or only about marks", () => {
    expect(canFix({ said: "i am", better: "I am." })).toBe(false);
    expect(canFix({ said: "he go", better: "he went / he goes" })).toBe(false);
    expect(canFix({ said: "I did", better: "I did …" })).toBe(false);
    expect(canFix({ said: "a b", better: "a ".repeat(15) })).toBe(false);
  });

  it("understands speech written in different ways", () => {
    const say = (said: string, answer: string) => ({ said, answer, also: [] });
    expect(heardRight(say("I am having 2 brothers", "I have two brothers"), "I have 2 brothers.")).toBe(true);
    expect(heardRight(say("He don't like tea", "He doesn't like tea"), "He does not like tea.")).toBe(true);
    expect(heardRight(say("I agree on you", "I'm with you"), "I am with you")).toBe(true);
    // One word written down wrongly is forgiven, unless it is the word that matters.
    expect(heardRight(say("I go to the market yesterday", "I went to the market yesterday"), "I went to a market yesterday")).toBe(true);
    expect(heardRight(say("I go to the market yesterday", "I went to the market yesterday"), "I want to the market yesterday")).toBe(false);
    const order = say("Could you tell me where is the bank", "Could you tell me where the bank is");
    expect(heardRight(order, "Could you tell me where is the bank?")).toBe(false);
    expect(heardRight(order, "Could you tell me where the bank is?")).toBe(true);
    expect(heardRight(order, "")).toBe(false);
  });

  it("keeps only well made puzzles from the AI", () => {
    const good = { mistake: 1, text: "Last night I __ a film.", answer: "watched", wrong: ["watch", "watching"], why: "It is over." };
    expect(wellMade([good], 1)).toEqual([{ ...good, mistake: 0, text: "Last night I ___ a film." }]);
    const bad = [
      { ...good, mistake: 2 },
      { ...good, text: "No gap here." },
      { ...good, text: "Two ___ gaps ___ here." },
      { ...good, wrong: ["Watched", "watch"] },
      { ...good, answer: "" },
      { ...good, why: " " },
    ];
    expect(wellMade(bad, 1)).toEqual([]);
    expect(wellMade([good, good], 1)).toHaveLength(1);
  });
});

describe("choosing puzzles", () => {
  const own = (n: number, rule = "past tense"): Fixable => ({
    id: `cown${String(n).padStart(10, "0")}`, rule, said: `I go there ${n} times`, better: `I went there ${n} times`, reason: "It is over.",
  });
  const none: Material = { mistakes: [], gaps: [], answers: [] };
  const kinds = (set: ReturnType<typeof pickSet>) => set.puzzles.map((p) => p.id.split("-")[0]);

  it("mixes five kinds, and works without any mistakes", () => {
    const set = pickSet(none, TODAY);
    expect(kinds(set)).toEqual(["fix", "word", "gap", "order", "say"]);
    expect(set.puzzles.some((p) => p.own)).toBe(false);
    expect(set.spare?.kind).toBe("choice");
    expect(set.puzzles.map((p) => p.id)).not.toContain(set.spare?.id);
  });

  it("puts the learner's own mistakes first, and the most frequent point before others", () => {
    const set = pickSet({ ...none, mistakes: [own(1, "articles"), own(2), own(3)], gaps: [{ ...GAPS[0], id: "cgap0000000001" }] }, TODAY);
    expect(set.puzzles.filter((p) => p.own).map((p) => p.id)).toEqual([`fix-${own(2).id}`, "gap-cgap0000000001", `say-${own(2).id}`]);
  });

  it("asks nothing twice on one day", () => {
    const answers: Material["answers"] = [];
    for (let i = 0; i < 12; i++) {
      const { puzzles } = pickSet({ ...none, mistakes: [own(1), own(2)], answers }, TODAY);
      expect(puzzles).toHaveLength(5);
      for (const { id } of puzzles) {
        expect(answers.some((a) => a.puzzleId === id), id).toBe(false);
        answers.push({ puzzleId: id, day: TODAY, right: true });
      }
    }
  });

  it("brings a miss back the next day, then after 3 and 7 days", () => {
    const id = "gap-g1";
    const due = (...given: [string, boolean][]) => readStandings(given.map(([day, right]) => ({ puzzleId: id, day, right }))).get(id)!.due;
    expect(due([ago(20), true])).toBeNull();
    expect(due([ago(20), false])).toBe(ago(19));
    expect(due([ago(20), false], [ago(19), true])).toBe(ago(16));
    expect(due([ago(20), false], [ago(19), true], [ago(16), true])).toBe(ago(9));
    expect(due([ago(20), false], [ago(19), true], [ago(16), true], [ago(9), true])).toBeNull();
    expect(due([ago(20), true], [ago(5), false])).toBe(ago(4));
    // Own mistakes come back even when they were right the first time.
    const mine = `fix-${own(1).id}`;
    expect(readStandings([{ puzzleId: mine, day: ago(4), right: true }]).get(mine)!.due).toBe(ago(1));
    const again = pickSet({ ...none, mistakes: [own(1), own(2)], answers: [{ puzzleId: mine, day: ago(4), right: true }] }, TODAY);
    expect(again.puzzles[0].id).toBe(mine);
  });

  it("keeps to the mistakes of one report when asked", () => {
    const mistakes = [1, 2, 3, 4, 5, 6].map((n) => own(n));
    const set = pickSet({ ...none, mistakes }, TODAY, true);
    expect(kinds(set)).toEqual(["fix", "fix", "fix", "fix", "say"]);
    const answers = mistakes.flatMap((m) => ["fix", "say"].map((kind) => ({ puzzleId: `${kind}-${m.id}`, day: TODAY, right: true })));
    expect(pickSet({ ...none, mistakes, answers }, TODAY, true).puzzles).toEqual([]);
    expect(pickSet(none, TODAY, true).puzzles).toEqual([]);
  });
});

describe("days", () => {
  it("counts days and weeks", () => {
    expect(dayFrom(dayNumber(TODAY))).toBe(TODAY);
    expect(dayNumber("2027-03-01") - dayNumber("2027-02-28")).toBe(1);
    // 18 January 2027 is a Monday.
    expect(weekNumber("2027-01-18")).toBe(weekNumber("2027-01-24"));
    expect(weekNumber("2027-01-17")).toBe(weekNumber("2027-01-18") - 1);
  });

  it("uses the learner's time zone, and survives a strange one", () => {
    const late = new Date("2026-12-26T20:00:00Z");
    expect(dayIn("Asia/Kolkata", late)).toBe("2026-12-27");
    expect(dayIn("America/New_York", late)).toBe("2026-12-26");
    expect(dayIn("Nowhere/Land", late)).toMatch(/^2026-12-2[67]$/);
  });
});

describe("the streak", () => {
  const streak = (...days: number[]) => readStreak(days.map((d) => spoke(ago(d))), TODAY);

  it("counts days in a row and leaves today open", () => {
    expect(readStreak([], TODAY)).toMatchObject({ now: 0, best: 0, atRisk: false });
    expect(streak(2, 1, 0)).toMatchObject({ now: 3, best: 3, atRisk: false });
    expect(streak(2, 1)).toMatchObject({ now: 2, atRisk: false });
    expect(streak(2, 1).week.map((d) => d.mark)).toEqual(["missed", "missed", "missed", "missed", "practised", "practised", "open"]);
  });

  it("forgives one missed day in any 7", () => {
    expect(streak(4, 3, 1, 0)).toMatchObject({ now: 4, best: 4 });
    expect(streak(4, 3, 1, 0).week.at(-3)).toEqual({ day: ago(2), mark: "rest" });
    // The rest day is used, so today matters.
    expect(streak(4, 3, 1)).toMatchObject({ now: 3, atRisk: true });
    expect(streak(5, 4, 2, 0)).toMatchObject({ now: 1, best: 3 });
    // Two in a row end it.
    expect(streak(5, 4, 3, 0)).toMatchObject({ now: 1, best: 3 });
    // Seven days later there is a new rest day.
    expect(streak(10, 8, 7, 6, 5, 4, 3, 1, 0)).toMatchObject({ now: 1 + 6 + 2 });
  });

  it("needs a whole set of puzzles when nothing was said", () => {
    expect(readStreak([{ ...emptyDay(TODAY), puzzles: 4 }], TODAY).now).toBe(0);
    expect(readStreak([{ ...emptyDay(TODAY), puzzles: 5 }], TODAY).now).toBe(1);
    expect(readStreak([{ ...emptyDay(TODAY), drilled: true }], TODAY).now).toBe(1);
  });
});

describe("quests and points", () => {
  it("gives three quests every day, with a new word on every second day", () => {
    const words = new Set<string>();
    for (let i = 0; i < WORDS.length * 2; i++) {
      const day = addDays(TODAY, i);
      const quests = questsFor(day);
      expect(new Set(quests.map((q) => q.id)).size).toBe(3);
      expect(quests[2].id === "word").toBe(isWordDay(day));
      if (isWordDay(day)) words.add(wordFor(day).word);
    }
    expect(words.size).toBe(WORDS.length);
  });

  it("pays for speaking, puzzles and finished quests", () => {
    expect(pointsOf(spoke(TODAY, { speechMs: 90_000 }))).toBe(15);
    expect(pointsOf(spoke(TODAY, { speechMs: 3 * MINUTE, puzzles: 5 }))).toBe(30 + 10 + 2 * 20);
    // Before quests began, only the speaking counts.
    expect(pointsOf(spoke("2026-12-20", { speechMs: 3 * MINUTE, puzzles: 5 }))).toBe(40);
  });

  it("makes each level a little longer", () => {
    expect(levelFor(0)).toEqual({ number: 1, into: 0, needs: 100 });
    expect(levelFor(99).number).toBe(1);
    expect(levelFor(100)).toEqual({ number: 2, into: 0, needs: 150 });
    expect(levelFor(260)).toEqual({ number: 3, into: 10, needs: 200 });
  });

  it("adds up the week and the whole history", () => {
    const monday = "2027-01-18";
    const days = [0, 1, 2].map((i) => spoke(addDays(monday, i), { speechMs: 10 * MINUTE, longestMs: 50_000, puzzles: 12, interview: 1, usedWord: true, topics: ["day", "food", "people", "weekend", "fun", "place", "work", "dreams"] }));
    const game = readGame(days, TODAY);
    expect(game.quests.every((q) => q.finished)).toBe(true);
    expect(game.totals).toMatchObject({ speechMs: 30 * MINUTE, puzzles: 36, bestStreak: 3, fullDays: 3 });
    const { id, finished } = game.challenge;
    expect(id).toBe(challengeFor(monday).id);
    expect(finished).toBe(id === "minutes" || id === "puzzles");
    expect(game.points).toBe(3 * (100 + 24 + 60) + (finished ? 100 : 0));
    expect(readGame([], TODAY)).toMatchObject({ points: 0, streak: { now: 0 }, totals: { fullDays: 0 } });
  });

  it("gives badges for showing up, and shows the closest ones next", () => {
    const zero = { speechMs: 0, puzzles: 0, bestStreak: 0, fullDays: 0, challenges: 0, talks: 0, interviews: 0, stories: 0, fixed: 0 };
    expect(readBadges(zero).filter((b) => b.earned)).toEqual([]);
    const some = readBadges({ ...zero, talks: 1, bestStreak: 2, speechMs: 9.5 * MINUTE });
    expect(some.filter((b) => b.earned).map((b) => b.id)).toEqual(["first-talk"]);
    expect(nextBadges(some, 2).map((b) => b.id)).toEqual(["speak-10", "streak-3"]);
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  });

  it("knows the choice for adding nothing", () => {
    expect(GAPS.filter((g) => g.answer === NOTHING).length).toBeGreaterThan(2);
    expect(sentenceOf(gapPuzzle(GAPS.find((g) => g.text.startsWith("I went"))!, false))).toBe("I went home after class.");
  });
});

