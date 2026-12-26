import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { numbersIn, withoutInventedNumbers } from "@/lib/interview/numbers";
import { INTERVIEWERS, mainAnswer, nextLine, planQuestions, type Reply } from "@/lib/interview/plan";
import { compareNumbers, ROUNDS, roundsResult } from "@/lib/interview/rounds";
import { STARTER_QUESTIONS, type Question } from "@/lib/questions";
import { confidenceChecks, readAreas } from "@/lib/talk/report";
import { startDatabase } from "./database.mjs";

const fake = vi.hoisted(() => ({
  transcript: "",
  /** What the interviewer wants to do next. */
  reply: { next: "move_on", reaction: "Thank you.", question: "" },
  fixes: [] as object[],
  invented: [] as number[],
  answered: null as ((model: string) => Response | null) | null,
  asked: [] as { model: string; input: string; kind: string }[],
}));

const [nisha, rao] = INTERVIEWERS;
const own = (id: string, type: Question["type"], text = `Own ${id}?`): Question => ({ id, type, text, source: "resume" });
const answer = (over = {}) => ({ speechMs: 60_000, words: 120, longPauses: 1, fillers: 0, repeats: 0, sounds: null, ...over });

describe("planning an interview", () => {
  const bank = [own("p1", "project"), own("p2", "project"), own("t1", "technical"), ...STARTER_QUESTIONS];

  it("opens with an introduction and asks about the learner's own work first", () => {
    const plan = planQuestions("full", 5, bank, []);
    expect(plan.map((q) => q.type)).toEqual(["hr", "project", "technical", "behavioural", "hr"]);
    expect(plan[0].text).toBe("Tell me about yourself.");
    expect(["Own p1?", "Own p2?"]).toContain(plan[1].text);
    expect(plan[2].text).toBe("Own t1?");
    expect(new Set(plan.map((q) => q.text)).size).toBe(5);
  });
  it("does not repeat a question until the others have been asked", () => {
    const asked: string[] = [];
    for (let i = 0; i < 4; i++) asked.unshift(...planQuestions("project", 3, bank, asked).map((q) => q.text));
    expect(new Set(asked).size).toBe(12);
    // All twelve have been asked now, so the oldest come round again.
    const again = planQuestions("project", 3, bank, asked).map((q) => q.text);
    expect(asked.slice(-3).toSorted()).toEqual(again.toSorted());
  });
  it("has enough questions for the longest interview of every type", () => {
    for (const type of ["full", "hr", "behavioural", "project", "technical"] as const) {
      expect(planQuestions(type, 8, STARTER_QUESTIONS, [])).toHaveLength(8);
    }
  });
});

describe("the interviewer's next line", () => {
  const plan = [{ type: "hr" as const, text: "Tell me about yourself." }, { type: "project" as const, text: "What did you build?" }];
  const line = (reply: Partial<Reply>, { at = 0, extras = 0, interviewer = nisha } = {}) =>
    nextLine({ interviewer, plan, at, extras }, { next: "move_on", reaction: "I see.", question: "", ...reply });

  it("asks the next question, and says goodbye after the last", () => {
    expect(line({})).toEqual({ text: "I see. What did you build?", question: 1, last: false });
    expect(line({}, { at: 1 })).toEqual({ text: `I see. ${nisha.goodbye}`, question: 1, last: true });
  });
  it("limits follow-ups by style, but still explains a question when asked", () => {
    const followUp = { next: "follow_up" as const, question: "What was the result?" };
    expect(line(followUp)).toEqual({ text: "I see. What was the result?", question: 0, last: false });
    expect(line(followUp, { extras: 1 }).question).toBe(1);
    expect(line(followUp, { extras: 1, interviewer: rao }).question).toBe(0);
    const explain = { next: "explain" as const, question: "Who are you, and what do you do?" };
    expect(line(explain, { extras: 2 }).question).toBe(0);
    expect(line(explain, { extras: 3 }).question).toBe(1);
  });
  it("never asks two questions, or a planned question early", () => {
    expect(line({ reaction: "Good. Did you like it? Thanks." }).text).toBe("Good. Thanks. What did you build?");
    expect(line({ next: "follow_up", question: "What did you build?" })).toEqual({ text: "I see. What did you build?", question: 1, last: false });
    expect(line({ next: "follow_up", question: " " }).question).toBe(1);
  });
  it("ends when the learner wants to stop", () => {
    expect(line({ next: "stop", reaction: "Of course. Take care." })).toEqual({ text: "Of course. Take care.", question: 0, last: true });
  });
});

describe("keeping advice true", () => {
  it("reads numbers in digits and in words", () => {
    expect(numbersIn("two hundred test users, 1,200 orders, twenty-five days, 2.5 seconds and three thousand five hundred")).toEqual([200, 1200, 25, 2.5, 3500]);
    expect(numbersIn("one hundred and five, two three, two lakh rupees")).toEqual([105, 2, 3, 200_000]);
  });
  it("removes sentences with a number nobody mentioned", () => {
    const sources = ["It has two hundred users and takes 2.5 seconds."];
    expect(withoutInventedNumbers("I built it for 200 users. We finished two days later. It took 2.5 seconds. In the end, …", sources)).toBe(
      "I built it for 200 users. It took 2.5 seconds. In the end, …",
    );
    expect(withoutInventedNumbers("One of my friends helped.", [])).toBe("One of my friends helped.");
  });
});

describe("numbers in an interview report", () => {
  it("judges length by the main answers, and adds an area for the answers", () => {
    const main = [answer(), answer({ speechMs: 70_000 })];
    const short = answer({ speechMs: 5000, words: 10 });
    expect(confidenceChecks([...main, short], main)[3]).toEqual({
      name: "Length of main answers", good: true, said: "65 seconds on average", aim: "about 60 to 90 seconds",
    });
    const level = (covered: ("fully" | "partly" | "no")[]) => readAreas(main, [], { covered, main })[0];
    expect(level(["fully", "fully"])).toMatchObject({ id: "answers", level: "Strong", detail: "2 of 2 questions answered fully" });
    expect(level(["fully", "partly", "no"])).toMatchObject({ level: "Getting there" });
    expect(level(["partly", "no"])).toMatchObject({ level: "Needs work" });
    expect(readAreas(main, []).map((a) => a.id)).toEqual(["grammar", "vocabulary", "pronunciation", "confidence"]);
  });
  it("takes the longest answer to a question as the main one", () => {
    const turn = (speaker: string, question: number, speechMs: number) => ({ speaker, question, speechMs });
    expect(mainAnswer([turn("learner", 0, 2000), turn("partner", 0, 0), turn("learner", 0, 40_000), turn("learner", 1, 90_000)], 0)?.speechMs).toBe(40_000);
    expect(mainAnswer([], 0)).toBeUndefined();
  });
  it("compares three rounds", () => {
    const rounds = [answer({ speechMs: 100_000, words: 150, longPauses: 5 }), answer(), answer({ speechMs: 50_000, words: 110, longPauses: 1 })];
    expect(compareNumbers(rounds)[1].values).toEqual(["90 words a minute", "120 words a minute", "132 words a minute"]);
    expect(roundsResult(rounds)).toBe("You spoke faster and paused less by the last round.");
    expect(roundsResult([answer(), answer(), answer()])).toContain("stayed about the same");
  });
});

let database: Awaited<ReturnType<typeof startDatabase>>;
let db: typeof import("@/lib/db").db;
let talks: typeof import("@/lib/talk/store");
let store: typeof import("@/lib/interview/store");
let stories: typeof import("@/lib/interview/stories");

type Body = { model: string; input: string; response_format: { schema: { properties: Record<string, unknown> } } };
/** Answers each kind of request the way the real service would. */
function answerFor({ input, response_format: { schema } }: Body): object {
  const { properties: asks } = schema;
  const has = (key: string) => key in asks;
  if (has("next") && has("reaction")) return fake.reply;
  if (has("fixes")) return { fixes: fake.fixes, strengths: ["You gave a clear example."] };
  if (has("answers")) {
    const numbers = [...input.matchAll(/^QUESTION (\d+)/gm)].map((m) => Number(m[1]));
    return { answers: numbers.map((question) => ({ question, covered: "partly", note: "Add the result.", stronger: "I built it myself. It has 900 users. In the end, …" })) };
  }
  if (has("invented")) return { invented: fake.invented };
  if (has("better")) return { covered: "fully", better: ["You gave the result."], next: "Say it more slowly." };
  if (has("missing")) return { title: "A bug", situation: "S", action: "A", result: "", missing: "How did it end?" };
  if (has("mistakes")) return { mistakes: [] };
  if (has("lines")) return { lines: [], strengths: ["Talk praise."], swaps: [], remember: ["The learner has an exam."] };
  return { parts: ["Hello", "Advice", "Task"].map((title) => ({ title, text: `${title}.` })), sounds: [] };
}

beforeAll(async () => {
  database = await startDatabase();
  Object.assign(process.env, { DATABASE_URL: database.url, DEEPGRAM_API_KEY: "d", GEMINI_API_KEY: "g", AZURE_SPEECH_KEY: "a", AZURE_SPEECH_REGION: "test" });
  ({ db } = await import("@/lib/db"));
  talks = await import("@/lib/talk/store");
  store = await import("@/lib/interview/store");
  stories = await import("@/lib/interview/stories");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    if (init?.method === "HEAD") return new Response();
    if (String(input).includes("deepgram")) {
      const words = fake.transcript.split(" ").filter(Boolean).map((word, i) => ({ word, start: i, end: i + 0.5 }));
      return Response.json({ results: { channels: [{ alternatives: [{ transcript: fake.transcript, words }] }] } });
    }
    if (String(input).includes("tts.speech")) return new Response("mp3");
    const body = JSON.parse(String(init!.body)) as Body;
    fake.asked.push({ model: body.model, input: body.input, kind: Object.keys(body.response_format.schema.properties).join() });
    return (
      fake.answered?.(body.model) ??
      Response.json({ steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(answerFor(body)) }] }] })
    );
  });
});
afterAll(async () => {
  await db().$disconnect();
  await database.stop();
});
beforeEach(async () => {
  Object.assign(fake, {
    transcript: "I built the payment screen for our food app and tested it with my friends",
    reply: { next: "move_on", reaction: "Thank you.", question: "" },
    fixes: [], invented: [], answered: null, asked: [],
  });
  await db().user.deleteMany();
  for (const id of ["asha", "ravi"]) {
    await db().user.create({ data: { id, name: id, email: `${id}@example.com`, emailVerified: true } });
  }
});

const wav = new ArrayBuffer(100);
const day = "2026-12-28";
const start = (over = {}) => store.startInterview("asha", { typeId: "full", interviewerId: "nisha", lengthId: "short", day, ...over });
const read = async (id: string) => (await talks.readTalk("asha", id))!;

describe("an interview", () => {
  it("greets, follows up, moves through the plan and ends", async () => {
    const id = await start();
    const opened = await read(id);
    expect(opened).toMatchObject({ partner: { name: "Nisha" }, topic: { name: "Full interview" }, ended: false });
    expect(opened.turns[0]).toMatchObject({ question: 0, text: `${nisha.hello} Tell me about yourself.` });

    fake.reply = { next: "follow_up", reaction: "Interesting.", question: "What was the result?" };
    const results = [];
    for (let i = 0; i < 6; i++) results.push((await talks.answerInTalk("asha", id, wav))!);
    // One follow-up for each of three questions, and then goodbye.
    expect(results.map((r) => r.turns[0].question)).toEqual([0, 0, 1, 1, 2, 2]);
    expect(results.map((r) => r.last)).toEqual([false, false, false, false, false, true]);
    // Only the first answer to each question is checked for pronunciation.
    expect(results.map((r) => r.listen)).toEqual([true, false, true, false, true, false]);
    expect(results[0].turns[1].text).toBe("Interesting. What was the result?");
    expect(results[5].turns[1].text).toContain(nisha.goodbye);
    expect(await talks.spokenText("asha", "turn", results[0].turns[1].id)).toMatchObject({ voice: nisha.voice });
  });
  it("shows the interviewer the resume, but never another learner's", async () => {
    for (const [userId, resumeText] of [["asha", "Built a food app."], ["ravi", "A private resume."]]) {
      await db().profile.create({ data: { userId, targetRole: "Tester", dailyMinutes: 10, resumeText, fillerWords: [] } });
    }
    await talks.answerInTalk("asha", await start(), wav);
    expect(fake.asked[0].input).toContain("Built a food app.");
    expect(fake.asked[0].input).not.toContain("private");
  });
  it("asks other questions next time", async () => {
    const texts = async (id: string) => (await read(id)).plan!.map((q) => q.text);
    const first = await texts(await start({ typeId: "technical" }));
    const second = await texts(await start({ typeId: "technical" }));
    expect(first.filter((t) => second.includes(t))).toEqual([]);
  });
  it("reports on the answers, removes made-up facts, and stays out of everyday talks", async () => {
    await stories.saveStory("asha", { theme: "help", title: "The new boy", situation: "He was lost.", action: "I helped.", result: "He stayed." });
    const id = await start();
    await talks.answerInTalk("asha", id, wav);
    await talks.finishTalk("asha", id);
    const fix = { question: 1, title: "Say the result", why: "It shows value.", instead: "It worked. My boss cried." };
    fake.fixes = [
      { ...fix, quote: "I built the payment screen" },
      { ...fix, quote: "words nobody said" },
      { ...fix, question: 2, quote: "I built the payment screen" },
    ];
    // Sentences are numbered: "I built it myself." and "In the end, …" stay, as
    // the one with 900 users is removed before the check.
    fake.invented = [4];
    expect(await talks.makeReport("asha", id)).toBe(true);
    const talk = await read(id);
    expect(talk.praise).toBe("You gave a clear example.");
    expect(talk.report!.interview).toEqual({
      answers: { 0: { covered: "partly", note: "Add the result.", stronger: "I built it myself. In the end, …" } },
      fixes: [{ question: 0, title: "Say the result", quote: "I built the payment screen", why: "It shows value.", instead: "It worked." }],
    });
    expect(fake.asked.find((a) => a.kind.startsWith("fixes"))!.input).toContain("The new boy");
    expect(await db().memory.count()).toBe(0);
    expect(await talks.spokenText("asha", "stronger", `${id}.0`)).toMatchObject({ text: "I built it myself. In the end, …" });
    expect(await talks.spokenText("ravi", "stronger", `${id}.0`)).toBeNull();

    fake.asked = [];
    await talks.makeLesson("asha", id);
    expect(fake.asked[0].input).toContain("ADVICE ON THE ANSWERS\n- Say the result.");
    expect(await talks.pastTalks("asha", { take: 5, kind: "talk" })).toEqual([]);
    expect(await talks.pastTalks("asha", { take: 5 })).toMatchObject([{ id, interview: true, topic: "Full interview" }]);
  });
  it("compares a new try with the first answer, for its own learner only", async () => {
    const id = await start();
    await talks.answerInTalk("asha", id, wav);
    expect(await store.retryQuestion("asha", id, 0, wav, "2026-12-26")).toBeNull();
    await talks.finishTalk("asha", id);
    fake.transcript = "I built the payment screen and two hundred people used it";
    expect(await store.retryQuestion("ravi", id, 0, wav, "2026-12-26")).toBeNull();
    // Question 2 was never reached.
    expect(await store.retryQuestion("asha", id, 1, wav, "2026-12-26")).toBeNull();
    await store.retryQuestion("asha", id, 0, wav, "2026-12-26");
    expect(await store.readRetries("asha", id)).toMatchObject([
      { question: 0, transcript: fake.transcript, review: { better: ["You gave the result."], next: "Say it more slowly." } },
    ]);
    expect(await store.readRetries("ravi", id)).toEqual([]);
    fake.transcript = "um yes";
    await expect(store.retryQuestion("asha", id, 0, wav, "2026-12-26")).rejects.toThrow("not clear enough");
  });
});

describe("three rounds", () => {
  it("saves each round in order, once, and then gives feedback once", async () => {
    const id = (await store.startRounds("asha", { questionId: "starter-hr-2", storyId: "", day }))!;
    expect(await store.saveRound("asha", id, "2", wav)).toBeNull();
    expect(await store.reviewRounds("asha", id)).toBe(false);
    for (const { step } of ROUNDS) {
      const { attemptId } = (await store.saveRound("asha", id, step, wav))!;
      expect(await store.saveRound("asha", id, step, wav)).toEqual({ attemptId });
    }
    expect(await store.saveRound("ravi", id, "1", wav)).toBeNull();
    fake.asked = [];
    expect(await store.reviewRounds("asha", id)).toBe(true);
    expect(fake.asked.some((a) => a.kind.startsWith("fixes"))).toBe(false);
    const asked = fake.asked.length;
    expect(await store.reviewRounds("asha", id)).toBe(true);
    expect(fake.asked).toHaveLength(asked);
    expect(await store.readRounds("asha", id)).toMatchObject({ question: "Why do you want this job?", review: { covered: "partly" } });
    expect(await store.readRounds("ravi", id)).toBeNull();
    expect(await talks.spokenText("ravi", "rounds", id)).toBeNull();
    expect(await store.pastRounds("asha", 5)).toMatchObject([{ id, done: 3 }]);
    // Rounds count as practice for the day.
    const { activeDays } = await import("@/lib/activity");
    expect([...(await activeDays("asha", day, day))]).toEqual([day]);
  });
  it("practises a story, and keeps the rounds when the story is deleted", async () => {
    await stories.saveStory("asha", { theme: "mistake", title: "T", situation: "S.", action: "A.", result: "R." });
    const [story] = await stories.readStories("asha");
    expect(await store.startRounds("ravi", { questionId: "", storyId: story.id, day })).toBeNull();
    const id = (await store.startRounds("asha", { questionId: "", storyId: story.id, day }))!;
    expect(await store.readRounds("asha", id)).toMatchObject({ type: "behavioural", story: { title: "T" } });
    await stories.removeStory("asha", story.id);
    expect(await store.readRounds("asha", id)).toMatchObject({ story: null });
  });
});

describe("stories", () => {
  const story = { theme: "proud", title: "My app", situation: "S.", action: "A.", result: "R." };
  it("saves, changes and deletes only the learner's own", async () => {
    expect(await stories.saveStory("asha", story)).toBe(true);
    const [{ id }] = await stories.readStories("asha");
    expect(await stories.saveStory("ravi", { ...story, title: "Stolen" }, id)).toBe(false);
    expect(await stories.saveStory("asha", { ...story, title: "Our app" }, id)).toBe(true);
    expect(await talks.spokenText("asha", "story", id)).toMatchObject({ text: "S. A. R." });
    expect(await talks.spokenText("ravi", "story", id)).toBeNull();
    await stories.removeStory("ravi", id);
    expect(await stories.readStories("asha")).toMatchObject([{ title: "Our app" }]);
  });
  it("needs every part and a known theme", () => {
    const bad = stories.storyInput.safeParse({ ...story, theme: "other", result: " " });
    expect(bad.error!.issues.map((i) => i.path[0]).toSorted()).toEqual(["result", "theme"]);
  });
});

// Last, because a used-up model is remembered.
describe("Gemini's daily limit", () => {
  it("skips a model that is used up for today, and says so when all are", async () => {
    const { compareAnswers } = await import("@/lib/ai/review-answers");
    const compare = () => compareAnswers({ question: "Q", first: "a", second: "b", advice: "" });
    const usedUp = () => Response.json({ error: { message: "limit: 20 requests per day on Free Tier" } }, { status: 429 });
    fake.answered = (model) => (model === "gemini-3.6-flash" ? usedUp() : null);
    await compare();
    await compare();
    expect(fake.asked.filter((a) => a.model === "gemini-3.6-flash")).toHaveLength(1);
    fake.answered = usedUp;
    await expect(compare()).rejects.toThrow("Today's free Gemini requests are used up");
    fake.asked = [];
    await expect(compare()).rejects.toThrow("Try again tomorrow");
    expect(fake.asked).toEqual([]);
  });
});
