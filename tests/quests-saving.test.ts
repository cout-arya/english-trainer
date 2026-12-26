import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SLIPS } from "@/lib/puzzles/bank";
import { startDatabase } from "./database.mjs";

type Body = { input: string; response_format: { schema: { properties: Record<string, unknown> } } };
const fake = vi.hoisted(() => ({ transcript: "", solve: (() => "watched") as (input: string) => string | null, broken: false, asked: 0 }));

let database: Awaited<ReturnType<typeof startDatabase>>;
let db: typeof import("@/lib/db").db;
let puzzles: typeof import("@/lib/puzzles/store");
let quests: typeof import("@/lib/quests/store");
let activity: typeof import("@/lib/activity");
let talks: typeof import("@/lib/talk/store");

// A word day: the word is asked for on every second day.
const DAY = "2026-12-27";
const wav = new ArrayBuffer(8);
const mistake = { said: "I go to college yesterday", better: "I went to college yesterday", rule: "past tense", reason: "It is over.", kind: "grammar" };

beforeAll(async () => {
  database = await startDatabase();
  Object.assign(process.env, { DATABASE_URL: database.url, DEEPGRAM_API_KEY: "d", GEMINI_API_KEY: "g" });
  ({ db } = await import("@/lib/db"));
  puzzles = await import("@/lib/puzzles/store");
  quests = await import("@/lib/quests/store");
  activity = await import("@/lib/activity");
  talks = await import("@/lib/talk/store");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    if (String(input).includes("deepgram")) {
      return Response.json({ results: { channels: [{ alternatives: [{ transcript: fake.transcript, words: [] }] }] } });
    }
    fake.asked++;
    // A refused key fails at once, without the waits for a busy service.
    if (fake.broken) return new Response("{}", { status: 403 });
    const body = JSON.parse(String(init!.body)) as Body;
    const answer = "puzzles" in body.response_format.schema.properties
      ? {
          puzzles: [
            { mistake: 1, text: "Last night I ___ a film.", answer: "watched", wrong: ["watch", "watching"], why: "It is over." },
            { mistake: 1, text: "Every day I ___ films.", answer: "watched", wrong: ["watch", "watching"], why: "This key is wrong." },
          ],
        }
      : { results: [{ number: 1, correct: [fake.solve(body.input)].filter(Boolean) }, { number: 2, correct: ["watch"] }] };
    return Response.json({ steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(answer) }] }] });
  });
});
afterAll(async () => {
  await db().$disconnect();
  await database.stop();
});
beforeEach(async () => {
  Object.assign(fake, { transcript: "", solve: () => "watched", broken: false, asked: 0 });
  await db().user.deleteMany();
  await db().user.createMany({ data: ["asha", "ravi"].map((id) => ({ id, name: id, email: `${id}@example.com` })) });
});

const turn = (position: number, text: string, speechMs: number, speaker = "learner") => ({ position, text, speechMs, speaker, words: 5 });
const talk = (userId: string, day: string, turns: ReturnType<typeof turn>[], over: object = {}) =>
  db().conversation.create({ data: { userId, topic: "food", partner: "anu", day, turns: { create: turns }, ...over } });
const correct = async (userId: string, over: object = {}) =>
  (await db().correction.create({ data: { userId, ...mistake, ...over } })).id;

describe("days of practice", () => {
  it("adds up talks, interviews, rounds, new tries, puzzles and drills", async () => {
    const { wordFor } = await import("@/lib/quests/words");
    const { isWordDay } = await import("@/lib/quests/quests");
    expect(isWordDay(DAY)).toBe(true);
    const form = wordFor(DAY).forms.at(-1)!;
    await talk("asha", DAY, [turn(0, "Hello", 0, "partner"), turn(1, "I eat rice", 20_000), turn(2, `So ${form.toUpperCase()}, yes.`, 50_000)]);
    const { id } = await talk("asha", DAY, [turn(0, `${form} said by the interviewer`, 0, "partner"), turn(1, "I built an app", 30_000)], { kind: "interview", topic: "hr" });
    await talk("ravi", DAY, [turn(0, "Not hers", 90_000)]);
    const attempt = { userId: "asha", prompt: "q", transcript: "a", speechMs: 10_000, words: 5, longPauses: 0, fillers: 0, repeats: 0 };
    await db().roundSet.create({ data: { userId: "asha", type: "hr", question: "q", day: "2026-12-28", attempts: { create: { ...attempt, step: "1" } } } });
    await db().attempt.createMany({ data: [{ ...attempt, conversationId: id, question: 0, day: "2026-12-28" }, { ...attempt, transcript: "Part of a baseline test, which is not practice" }] });
    await db().practiceDay.create({ data: { userId: "asha", day: "2026-12-30", clear: 1, swapped: 0 } });
    for (const puzzleId of ["gap-g1", "gap-g2"]) await puzzles.answerPuzzle("asha", puzzleId, "2026-12-29", "");

    const days = await activity.readDays("asha", "2026-12-31");
    expect(days).toEqual([
      { day: DAY, answers: 3, speechMs: 100_000, longestMs: 50_000, interview: 1, topics: ["food"], usedWord: true, puzzles: 0, drilled: false },
      { day: "2026-12-28", answers: 2, speechMs: 20_000, longestMs: 10_000, interview: 2, topics: [], usedWord: false, puzzles: 0, drilled: false },
      { day: "2026-12-29", answers: 0, speechMs: 0, longestMs: 0, interview: 0, topics: [], usedWord: false, puzzles: 2, drilled: false },
      { day: "2026-12-30", answers: 0, speechMs: 0, longestMs: 0, interview: 0, topics: [], usedWord: false, puzzles: 0, drilled: true },
    ]);
    // Two puzzles are not a whole set, so that day does not count.
    expect([...(await activity.activeDays("asha", "2026-12-28", "2026-12-31"))]).toEqual(["2026-12-28", "2026-12-30"]);
    const game = await quests.openGame("asha", DAY);
    expect(game.quests.map((q) => q.finished)).toEqual([false, false, true]);
    expect(await quests.readAchievements("asha", game)).toMatchObject({ talks: 1, interviews: 1, stories: 0, fixed: 0 });
    expect((await quests.openGame("ravi", DAY)).quests.at(-1)!.finished).toBe(false);
  });
});

describe("answering puzzles", () => {
  it("saves the first answer of the day, only for a puzzle the learner has", async () => {
    const id = `fix-${await correct("asha")}`;
    expect(await puzzles.answerPuzzle("ravi", id, DAY, mistake.better)).toBeNull();
    expect(await puzzles.answerPuzzle("asha", "gap-unknown", DAY, "x")).toBeNull();
    expect(await puzzles.answerPuzzle("asha", "strange id", DAY, "x")).toBeNull();
    expect(await puzzles.answerPuzzle("asha", id, DAY, "i went to college yesterday")).toEqual({ right: true });
    expect(await puzzles.answerPuzzle("asha", id, DAY, "wrong")).toEqual({ right: false });
    expect(await db().puzzleAnswer.findMany()).toEqual([{ userId: "asha", puzzleId: id, day: DAY, right: true }]);
    const game = await quests.openGame("asha", DAY);
    expect(await quests.readAchievements("asha", game)).toMatchObject({ fixed: 1, puzzles: 1 });
  });

  it("marks speech from the recording, and lets the learner try again", async () => {
    const id = `say-${SLIPS[0].id}`;
    fake.transcript = "I am having two brothers.";
    expect(await puzzles.sayAnswer("asha", id, DAY, wav)).toEqual({ right: false, heard: fake.transcript });
    expect(await db().puzzleAnswer.count()).toBe(0);
    fake.transcript = "I have two brothers.";
    expect(await puzzles.sayAnswer("asha", id, DAY, wav)).toMatchObject({ right: true });
    expect(await db().puzzleAnswer.findMany()).toMatchObject([{ puzzleId: id, right: true }]);
    // Typing the right words does not count as saying them.
    expect(await puzzles.answerPuzzle("asha", `say-${SLIPS[1].id}`, DAY, SLIPS[1].better)).toEqual({ right: false });
    expect(await puzzles.sayAnswer("asha", "gap-g1", DAY, wav)).toBeNull();
    fake.transcript = " ";
    await expect(puzzles.sayAnswer("asha", id, DAY, wav)).rejects.toThrow("didn't hear");
  });

  it("chooses a set from the learner's own mistakes, or from one report", async () => {
    const { id: talkId } = await talk("asha", DAY, [turn(0, "x", 1000)]);
    const mine = await correct("asha", { conversationId: talkId });
    await correct("asha", { said: "he go", better: "he went" });
    await correct("ravi", { said: "she go", better: "she went" });
    const set = await puzzles.openSet("asha", DAY);
    expect(set.puzzles.filter((p) => p.own)).toHaveLength(2);
    expect(set.puzzles).toHaveLength(5);
    const report = await puzzles.openSet("asha", DAY, talkId);
    expect(report.puzzles.map((p) => p.id)).toEqual([`fix-${mine}`, `say-${mine}`]);
    expect((await puzzles.openSet("ravi", DAY, talkId)).puzzles).toEqual([]);
    expect(await talks.spokenText("asha", "puzzle", `fix-${mine}`)).toMatchObject({ text: mistake.better });
    expect(await talks.spokenText("ravi", "puzzle", `fix-${mine}`)).toBeNull();
    expect(await talks.spokenText("ravi", "puzzle", "gap-g1")).toMatchObject({ text: "Yesterday I went to my friend's house." });
  });
});

describe("writing new puzzles", () => {
  it("keeps only puzzles that both models solve the same way", async () => {
    const id = await correct("asha");
    expect(await puzzles.makePuzzles("asha")).toBe(1);
    expect(await db().puzzle.findMany()).toMatchObject([{ userId: "asha", correctionId: id, text: "Last night I ___ a film.", answer: "watched", rule: "past tense" }]);
    const [made] = await db().puzzle.findMany();
    expect((await puzzles.openSet("asha", DAY)).puzzles.map((p) => p.id)).toContain(`gap-${made.id}`);
    expect(await puzzles.answerPuzzle("ravi", `gap-${made.id}`, DAY, "watched")).toBeNull();
    expect(await puzzles.answerPuzzle("asha", `gap-${made.id}`, DAY, "watched")).toEqual({ right: true });
    // The same mistake is not sent again.
    const { asked } = fake;
    expect(await puzzles.makePuzzles("asha")).toBe(0);
    expect(fake.asked).toBe(asked);
  });

  it("drops a puzzle when one model finds another answer", async () => {
    await correct("asha");
    let turnOf = 0;
    fake.solve = () => (turnOf++ ? "watching" : "watched");
    expect(await puzzles.makePuzzles("asha")).toBe(0);
  });

  it("writes them once for two visits at the same moment", async () => {
    await correct("asha");
    const counts = await Promise.all([puzzles.makePuzzles("asha"), puzzles.makePuzzles("asha")]);
    expect(counts.sort()).toEqual([0, 1]);
  });

  it("tries the mistakes again after a problem", async () => {
    await correct("asha");
    fake.broken = true;
    expect(await puzzles.makePuzzles("asha")).toBe(0);
    expect(await db().correction.count({ where: { puzzledAt: null } })).toBe(1);
    fake.broken = false;
    expect(await puzzles.makePuzzles("asha")).toBe(1);
  });
});

describe("the Today and Progress pages", () => {
  it("counts recent interviews of this learner until the interview date", async () => {
    const { readCountdown } = await import("@/lib/today-store");
    await db().profile.create({ data: { userId: "asha", targetRole: "Developer", interviewDate: "2027-01-06", dailyMinutes: 20, fillerWords: [] } });
    const interview = { kind: "interview", topic: "hr" };
    await talk("asha", "2026-12-21", [turn(0, "Yes", 9_000)], interview);
    await talk("asha", "2026-12-20", [turn(0, "Too long ago", 9_000)], interview);
    await talk("asha", DAY, [turn(0, "Nobody answered", 0, "partner")], interview);
    await talk("asha", DAY, [turn(0, "A friendly talk", 9_000)]);
    await talk("ravi", DAY, [turn(0, "Not hers", 9_000)], interview);
    expect(await readCountdown("asha", DAY)).toMatchObject({ days: 10, goal: { target: 2, done: 1 } });
    expect(await readCountdown("ravi", DAY)).toMatchObject({ days: null, goal: null });
  });

  it("suggests the last partner, and the topic asked for today or the one talked about least", async () => {
    const { suggestTalk } = await import("@/lib/today-store");
    const { askedTopic } = await import("@/lib/quests/quests");
    const { TOPICS, PARTNERS } = await import("@/lib/talk/topics");
    const free = ["2026-12-27", "2026-12-28", "2026-12-29"].find((day) => !askedTopic(day))!;
    expect(await suggestTalk("asha", free)).toEqual({ partner: PARTNERS[0], topic: TOPICS[0] });
    await talk("asha", DAY, [], { topic: TOPICS[0].id, partner: PARTNERS[1].id });
    expect(await suggestTalk("asha", free)).toEqual({ partner: PARTNERS[1], topic: TOPICS[1] });
    const asked = Array.from({ length: 12 }, (_, i) => `2026-12-${10 + i}`).find((day) => askedTopic(day))!;
    expect((await suggestTalk("asha", asked)).topic).toEqual(askedTopic(asked));
  });

  it("adds up each talk for the charts, oldest first, without short ones", async () => {
    const { readSpoken, readStart } = await import("@/lib/trends-store");
    const at = (hour: number) => ({ startedAt: new Date(Date.UTC(2026, 11, 27, hour)) });
    const { id } = await talk("asha", DAY, [turn(0, "Hi", 0, "partner"), turn(1, "a", 20_000), turn(2, "b", 10_000)], { ...at(9), report: {} });
    await correct("asha", { conversationId: id });
    await talk("asha", DAY, [turn(0, "a", 16_000)], { ...at(8), kind: "interview", topic: "hr" });
    await talk("asha", DAY, [turn(0, "short", 5_000)], at(7));
    await talk("ravi", DAY, [turn(0, "Not hers", 50_000)], at(10));
    const spoken = await readSpoken("asha");
    expect(spoken).toEqual([
      expect.objectContaining({ name: expect.stringMatching(/^Interview: /), speechMs: 16_000, words: 5, mistakes: null }),
      { id, day: DAY, name: "Food", speechMs: 30_000, words: 10, longPauses: 0, fillers: 0, repeats: 0, mistakes: 1 },
    ]);

    expect(await readStart("asha")).toBeNull();
    const answer = { userId: "asha", prompt: "q", transcript: "a", speechMs: 30_000, words: 50, longPauses: 1, fillers: 2, repeats: 0, covered: true };
    await db().baseline.create({ data: { userId: "asha", finishedAt: new Date("2026-12-20T10:00:00Z"), attempts: { create: [{ ...answer, step: "1" }, { ...answer, step: "2" }, { ...answer, step: "passage", covered: null }] } } });
    expect(await readStart("asha")).toMatchObject({ day: "2026-12-20", speechMs: 60_000, words: 100, longPauses: 2, fillers: 4 });
  });
});
