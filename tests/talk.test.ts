import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { watchForSilence } from "@/components/talk/listen";
import { checkReview, continueTalk } from "@/lib/ai/talk";
import { showDay, showLength } from "@/lib/talk/show";
import { MAX_ANSWERS, PARTNERS, TOPICS } from "@/lib/talk/topics";
import { startDatabase } from "./database.mjs";

const fake = vi.hoisted(() => ({
  transcript: "",
  gemini: (() => ({})) as (body: { input: string; response_format: { schema: { properties: object } } }) => unknown,
  inputs: [] as string[],
}));

let database: Awaited<ReturnType<typeof startDatabase>>;
let db: typeof import("@/lib/db").db;
let store: typeof import("@/lib/talk/store");

const LINE = { reply: "Nice! What did you eat?", starters: ["I ate...", "For lunch"] };
const REVIEW = {
  praise: "You told your story clearly.",
  corrections: [{ said: "I go to college yesterday", better: "I went to college yesterday", reason: "It is over now." }],
  remember: ["The learner has an exam on Monday."],
};
const both = (review: unknown = REVIEW) => (body: { response_format: { schema: { properties: object } } }) =>
  "corrections" in body.response_format.schema.properties ? review : LINE;

beforeAll(async () => {
  database = await startDatabase();
  Object.assign(process.env, { DATABASE_URL: database.url, DEEPGRAM_API_KEY: "d", GEMINI_API_KEY: "g", AZURE_SPEECH_KEY: "a", AZURE_SPEECH_REGION: "test" });
  ({ db } = await import("@/lib/db"));
  store = await import("@/lib/talk/store");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    if (String(input).includes("deepgram")) {
      const words = fake.transcript.split(" ").filter(Boolean).map((word, i) => ({ word, start: i, end: i + 0.5 }));
      return Response.json({ results: { channels: [{ alternatives: [{ transcript: fake.transcript, words }] }] } });
    }
    if (String(input).includes("tts.speech")) return new Response("mp3");
    const body = JSON.parse(String(init!.body));
    fake.inputs.push(body.input);
    const answer = await fake.gemini(body);
    if (answer instanceof Response) return answer;
    return Response.json({ steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(answer) }] }] });
  });
});
afterAll(async () => {
  await db().$disconnect();
  await database.stop();
});
beforeEach(async () => {
  fake.inputs = [];
  fake.gemini = both();
  fake.transcript = "I go to college yesterday and I met my friends there for a long time";
  await db().user.deleteMany();
  for (const id of ["asha", "ravi"]) {
    await db().user.create({ data: { id, name: id, email: `${id}@example.com`, emailVerified: true } });
  }
});

const wav = new ArrayBuffer(100);
const start = (userId = "asha", topicId = "food") => store.startTalk(userId, { topicId, partnerId: "dev", day: "2026-12-26" });

describe("a talk", () => {
  it("opens at once with a ready question, and a different one next time", async () => {
    const first = (await store.readTalk("asha", await start()))!;
    const second = (await store.readTalk("asha", await start()))!;
    expect(first).toMatchObject({ ended: false, partner: { name: "Dev" }, topic: { id: "food" } });
    expect(first.turns[0].text).not.toBe(second.turns[0].text);
    expect(fake.inputs).toEqual([]);
  });
  it("saves what was said and replies with two ways to begin", async () => {
    const id = await start();
    const { turns, last, voice } = (await store.answerInTalk("asha", id, wav))!;
    expect(last).toBe(false);
    expect(Buffer.from(voice!, "base64").toString()).toBe("mp3");
    expect(turns).toMatchObject([
      { speaker: "learner", text: fake.transcript, words: 15 },
      { speaker: "partner", text: LINE.reply, starters: ["I ate…", "For lunch…"] },
    ]);
    expect(fake.inputs[0]).toContain(`LEARNER: ${fake.transcript}`);
    expect((await store.readTalk("asha", id))!.turns).toHaveLength(3);
  });
  it("saves nothing when no words were heard, or when the reply fails", async () => {
    const id = await start();
    fake.transcript = "";
    await expect(store.answerInTalk("asha", id, wav)).rejects.toThrow("didn't hear any words");
    fake.transcript = "Hello there";
    fake.gemini = () => new Response("{}", { status: 503 });
    await expect(store.answerInTalk("asha", id, wav)).rejects.toThrow("Gemini");
    expect((await store.readTalk("asha", id))!.turns).toHaveLength(1);
  });
  it("says goodbye after the last answer", async () => {
    const id = await start();
    await db().turn.createMany({
      data: Array.from({ length: (MAX_ANSWERS - 1) * 2 }, (_, i) => ({
        conversationId: id, position: i + 1, speaker: i % 2 ? "partner" : "learner", text: "x", starters: [],
      })),
    });
    const result = (await store.answerInTalk("asha", id, wav))!;
    expect(result.last).toBe(true);
    expect(result.turns[1].starters).toEqual([]);
    expect(fake.inputs.at(-1)).toContain("say goodbye");
  });
  it("belongs to one learner", async () => {
    const id = await start();
    const { turns } = (await store.answerInTalk("asha", id, wav))!;
    expect(await store.readTalk("ravi", id)).toBeNull();
    expect(await store.answerInTalk("ravi", id, wav)).toBeNull();
    await store.finishTalk("ravi", id);
    expect((await store.readTalk("asha", id))!.ended).toBe(false);
    expect(await store.spokenText("ravi", "turn", turns[1].id)).toBeNull();
    expect(await store.spokenText("asha", "turn", turns[1].id)).toEqual({ text: LINE.reply, voice: PARTNERS[1].voice });
    expect(await store.recentTalks("ravi")).toEqual([]);
  });
});

describe("after a talk", () => {
  it("reviews it once, even if asked twice at the same time", async () => {
    const id = await start();
    await store.answerInTalk("asha", id, wav);
    await Promise.all([store.finishTalk("asha", id), store.finishTalk("asha", id)]);
    const talk = (await store.readTalk("asha", id))!;
    expect(talk).toMatchObject({ ended: true, praise: REVIEW.praise, corrections: REVIEW.corrections });
    expect(await store.readMemories("asha")).toEqual(REVIEW.remember);
    expect(await store.answerInTalk("asha", id, wav)).toBeNull();
    expect(await store.recentTalks("asha")).toMatchObject([{ topic: "Food", ended: true, day: "2026-12-26" }]);
  });
  it("still ends when the review fails, and can be reviewed later", async () => {
    const id = await start();
    await store.answerInTalk("asha", id, wav);
    fake.gemini = () => new Response("{}", { status: 503 });
    await expect(store.finishTalk("asha", id)).rejects.toThrow("Gemini");
    expect(await store.readTalk("asha", id)).toMatchObject({ ended: true, praise: null });
    fake.gemini = both();
    await store.finishTalk("asha", id);
    expect((await store.readTalk("asha", id))!.praise).toBe(REVIEW.praise);
  });
  it("does not judge a very short talk", async () => {
    const id = await start();
    fake.transcript = "Yes I am fine";
    await store.answerInTalk("asha", id, wav);
    const asked = fake.inputs.length;
    await store.finishTalk("asha", id);
    expect(fake.inputs).toHaveLength(asked);
    const talk = (await store.readTalk("asha", id))!;
    expect(talk).toMatchObject({ ended: true, praise: null, corrections: [] });
    expect(store.enoughToReview(talk.turns)).toBe(false);
  });
  it("brings up a memory next time, keeps only recent ones, and can forget them", async () => {
    await db().memory.createMany({
      data: Array.from({ length: 12 }, (_, i) => ({ userId: "asha", text: `Old fact ${i}`, createdAt: new Date(2026, 0, i + 1) })),
    });
    const id = await start();
    expect(fake.inputs[0]).toContain("Old fact 11");
    expect((await store.readTalk("asha", id))!.turns[0].text).toBe(LINE.reply);
    await store.answerInTalk("asha", id, wav);
    await store.finishTalk("asha", id);
    expect(await db().memory.count({ where: { userId: "asha" } })).toBe(12);
    expect((await store.readMemories("asha"))[0]).toBe(REVIEW.remember[0]);
    await store.forgetMemories("asha");
    expect(await store.readMemories("asha")).toEqual([]);
  });
  it("uses a ready question when a memory cannot be used", async () => {
    await db().memory.create({ data: { userId: "asha", text: "The learner likes tea." } });
    fake.gemini = () => new Response("{}", { status: 503 });
    const talk = (await store.readTalk("asha", await start()))!;
    expect(TOPICS[1].openers.map((o) => o.text)).toContain(talk.turns[0].text);
  });
});

describe("checking a review", () => {
  const c = (said: string, better = "A better way") => ({ said, better, reason: "Because." });
  it("drops corrections that were never said, change nothing or repeat", () => {
    const { corrections } = checkReview(
      { praise: "Good.", remember: ["a", "", "b", "c"], corrections: [c("I go there"), c("i go, there!"), c("She never said it"), c("We was late", "we was late."), c("late"), c("we was late")] },
      ["Yesterday I go there.", "We was late"],
    );
    expect(corrections.map((x) => x.said)).toEqual(["I go there", "we was late"]);
  });
  it("shows at most three corrections and keeps two facts", () => {
    const review = checkReview(
      { praise: "Good.", remember: ["a", "", "b", "c"], corrections: ["a b", "b c", "c d", "d e"].map((s) => c(s)) },
      ["a b c d e"],
    );
    expect(review.corrections).toHaveLength(3);
    expect(review.remember).toEqual(["a", "b"]);
  });
});

describe("knowing when the learner has finished", () => {
  let level = 0.002;
  const analyser = {
    fftSize: 8,
    getFloatTimeDomainData: (out: Float32Array) => out.fill(level),
  } as unknown as AnalyserNode;
  const listen = () => {
    const events: string[] = [];
    const stop = watchForSilence(analyser, { onDone: () => events.push("done"), onStuck: () => events.push("stuck") });
    return { events, stop };
  };
  const hear = (value: number, ms: number) => {
    level = value;
    vi.advanceTimersByTime(ms);
  };
  beforeEach(() => {
    vi.useFakeTimers();
    level = 0.002;
  });
  afterEach(() => vi.useRealTimers());

  it("waits through a pause of 2.5 seconds, then stops after 3 seconds of silence", () => {
    const { events } = listen();
    hear(0.002, 500);
    hear(0.1, 1000);
    hear(0.002, 2500);
    hear(0.1, 1000);
    expect(events).toEqual([]);
    hear(0.002, 2900);
    expect(events).toEqual([]);
    hear(0.002, 200);
    expect(events).toEqual(["done"]);
    hear(0.002, 9000);
    expect(events).toEqual(["done"]);
  });
  it("offers help once when nothing is said, and never ends the turn", () => {
    const { events } = listen();
    hear(0.002, 30_000);
    expect(events).toEqual(["stuck"]);
  });
  it("is not fooled by a noisy room or a short click", () => {
    const { events } = listen();
    hear(0.02, 2000);
    hear(0.2, 200);
    hear(0.02, 4000);
    expect(events).toEqual([]);
  });
});

describe("asking two models", () => {
  const talk = { partner: PARTNERS[0], topic: TOPICS[0], lines: [{ speaker: "learner" as const, text: "Hi" }], last: false };
  const answer = (reply: string) =>
    Response.json({ steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify({ ...LINE, reply }) }] }] });
  /** `slow` never answers, `fail` fails at once, and other text is the reply. */
  const models = (first: string, second: string) => {
    const asked: string[] = [];
    fake.gemini = (body) => {
      const { model } = body as unknown as { model: string };
      asked.push(model);
      const how = asked.length === 1 ? first : second;
      if (how === "slow") return new Promise(() => {});
      return how === "fail" ? new Response("{}", { status: 503 }) : answer(how);
    };
    return asked;
  };
  it("does not ask the second when the first is quick", async () => {
    const asked = models("first", "second");
    expect((await continueTalk(talk)).text).toBe("first");
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect(asked).toHaveLength(1);
  });
  it("uses the second at once after a failure, and soon when the first stalls", async () => {
    let asked = models("fail", "second");
    let started = Date.now();
    expect((await continueTalk(talk)).text).toBe("second");
    expect(Date.now() - started).toBeLessThan(1000);
    asked = models("slow", "second");
    started = Date.now();
    expect((await continueTalk(talk)).text).toBe("second");
    expect(Date.now() - started).toBeGreaterThan(800);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(new Set(asked).size).toBe(2);
  });
});

describe("showing times", () => {
  it("writes lengths and days simply", () => {
    expect([1000, 45_000, 60_000, 200_400].map(showLength)).toEqual(["1 second", "45 seconds", "1 min", "3 min 20 sec"]);
    expect(showDay("2026-12-26")).toMatch(/^Sat,? 26 Dec$/);
  });
});
