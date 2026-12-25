import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BASELINE_STEPS } from "@/lib/baseline";
import { BASELINE_DRILLS } from "@/lib/drills";
import { startDatabase } from "./database.mjs";

const fake = vi.hoisted(() => ({
  azure: {} as unknown,
  words: [] as { word: string; start: number; end: number }[],
  gemini: (() => ({})) as (body: { input: string }) => unknown,
  calls: [] as { url: string; body: string }[],
}));
vi.mock("@/lib/speech/azure", async (original) => ({ ...(await original<object>()), assess: async () => fake.azure }));

let database: Awaited<ReturnType<typeof startDatabase>>;
let db: typeof import("@/lib/db").db;
let baseline: typeof import("@/lib/baseline-store");
let profile: typeof import("@/lib/profile");

beforeAll(async () => {
  database = await startDatabase();
  Object.assign(process.env, { DATABASE_URL: database.url, DEEPGRAM_API_KEY: "d", GEMINI_API_KEY: "g" });
  ({ db } = await import("@/lib/db"));
  baseline = await import("@/lib/baseline-store");
  profile = await import("@/lib/profile");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input);
    fake.calls.push({ url, body: typeof init?.body === "string" ? init.body : "" });
    if (url.includes("deepgram")) {
      return Response.json({
        results: { channels: [{ alternatives: [{ transcript: fake.words.map((w) => w.word).join(" "), words: fake.words }] }] },
      });
    }
    const answer = fake.gemini(JSON.parse(String(init!.body)));
    if (answer instanceof Response) return answer;
    return Response.json({ steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text: JSON.stringify(answer) }] }] });
  });
});
afterAll(async () => {
  await db().$disconnect();
  await database.stop();
});
beforeEach(async () => {
  fake.calls = [];
  await db().user.deleteMany();
  for (const id of ["asha", "ravi"]) {
    await db().user.create({ data: { id, name: "Asha Rao", email: `${id}@example.com`, emailVerified: true } });
  }
});

const wav = new ArrayBuffer(100);
const today = "2026-12-25";
const goal = { targetRole: "Software developer", interviewDate: "", dailyMinutes: 20 };
const timed = (count: number, seconds: number) =>
  Array.from({ length: count }, (_, i) => ({ word: `w${i}`, start: (i * seconds) / count, end: ((i + 1) * seconds) / count }));
const sayClearly = (id: string) => {
  const drill = BASELINE_DRILLS.find((d) => d.id === id);
  if (!drill) return;
  fake.azure = {
    NBest: [{ Words: drill.words.map((w) => ({
      Word: w.key,
      Phonemes: w.sounds.map((s) => {
        const Phoneme = s === "s" ? "s" : "ʃ";
        return { Phoneme, PronunciationAssessment: { NBestPhonemes: [{ Phoneme, Score: 90 }] } };
      }),
    })) }],
  };
};

describe("baseline test", () => {
  it("saves each step, finishes on the last one and gives every measure a value", async () => {
    await baseline.startBaseline("asha");
    await db().practiceDay.createMany({
      data: ["2026-12-25", "2026-12-19", "2026-12-18"].map((day) => ({ userId: "asha", day, clear: 1, swapped: 0 })),
    });
    fake.words = timed(150, 70);
    fake.gemini = () => ({ covered: true });
    for (const [i, step] of BASELINE_STEPS.entries()) {
      sayClearly(step.id);
      const result = await baseline.saveStep("asha", step.id, wav, today);
      expect(result.done).toHaveLength(i + 1);
      expect(result.finished).toBe(i === BASELINE_STEPS.length - 1);
    }
    const [done] = await baseline.readBaselines("asha");
    // 19 December is inside the last 7 days, and 18 December is not.
    expect(done).toMatchObject({ sounds: { swapped: 0, total: 21 }, activeDays: 2 });
    expect(done.attempts.map((a) => [a.step, a.covered])).toEqual([["answer-1", true], ["answer-2", true], ["passage", null]]);
    expect(await baseline.openBaseline("asha")).toBeNull();
    expect(await baseline.readBaselines("ravi")).toEqual([]);
    expect(fake.calls.filter((c) => c.url.includes("deepgram")).every((c) => c.url.includes("mip_opt_out=true"))).toBe(true);
  });
  it("saves nothing when no voice was heard", async () => {
    await baseline.startBaseline("asha");
    fake.azure = {};
    fake.words = [];
    await expect(baseline.saveStep("asha", BASELINE_STEPS[0].id, wav, today)).rejects.toThrow("not clear enough");
    await expect(baseline.saveStep("asha", "passage", wav, today)).rejects.toThrow("not clear enough");
    expect((await baseline.openBaseline("asha"))?.done).toEqual([]);
  });
  it("does not save an answer that could not be checked", async () => {
    await baseline.startBaseline("asha");
    fake.words = timed(50, 30);
    fake.gemini = () => new Response("{}", { status: 503 });
    await expect(baseline.saveStep("asha", "answer-1", wav, today)).rejects.toThrow("Gemini");
    expect(await db().attempt.count()).toBe(0);
  });
  it("keeps one result when the same step is sent twice at once", async () => {
    await baseline.startBaseline("asha");
    fake.words = timed(50, 30);
    await Promise.all([1, 2].map(() => baseline.saveStep("asha", "passage", wav, today)));
    expect(await db().attempt.count()).toBe(1);
  });
  it("starts again without losing a finished test", async () => {
    await db().baseline.create({ data: { userId: "asha", finishedAt: new Date(), activeDays: 0 } });
    await baseline.startBaseline("asha");
    await baseline.startBaseline("asha");
    expect(await db().baseline.count({ where: { userId: "asha" } })).toBe(2);
    expect(await baseline.readBaselines("asha")).toHaveLength(1);
  });
});

describe("profile and questions", () => {
  const resume = "Asha Rao\nasha@example.com\nBuilt a food ordering app with React and Node.js for 200 test users.";
  const details = { resumeText: resume, jobDescription: "Build REST APIs in Node.js", fillerWords: ["basically"] };
  const write = (count: number, from = 0) => ({
    questions: Array.from({ length: count }, (_, i) => ({
      type: "project", text: `Question number ${from + i} about the app?`, source: "resume", quote: "food ordering app",
    })),
  });

  it("removes contact details before saving, and before Gemini sees the resume", async () => {
    await profile.saveGoal("asha", goal);
    const { removed } = await profile.saveDetails({ id: "asha", name: "Asha Rao" }, details);
    expect(removed).toEqual(["email", "name"]);
    fake.gemini = () => write(12);
    await profile.createQuestions("asha");
    const saved = await db().profile.findUniqueOrThrow({ where: { userId: "asha" } });
    for (const text of [saved.resumeText, ...fake.calls.map((c) => c.body)]) {
      expect(text).toContain("food ordering app");
      expect(text).not.toMatch(/asha/i);
    }
    expect(fake.calls[0].body).toContain('"store":false');
  });
  it("asks once more when too many questions are dropped", async () => {
    await profile.saveGoal("asha", goal);
    await profile.saveDetails({ id: "asha", name: "Asha Rao" }, details);
    fake.gemini = ({ input }) => (input.includes("ALREADY WRITTEN") ? write(6, 6) : write(6));
    expect(await profile.createQuestions("asha")).toBe(12);
  });
  it("keeps the old questions when new ones cannot be written", async () => {
    await profile.saveGoal("asha", goal);
    await profile.saveDetails({ id: "asha", name: "Asha Rao" }, details);
    fake.gemini = () => write(12);
    await profile.createQuestions("asha");
    fake.gemini = () => write(2);
    await expect(profile.createQuestions("asha")).rejects.toThrow("not enough detail");
    fake.gemini = () => new Response("{}", { status: 429 });
    await expect(profile.createQuestions("asha")).rejects.toThrow("limit");
    expect(await db().question.count({ where: { userId: "asha" } })).toBe(12);
  });
  it("replaces written questions, keeps the learner's own, and separates learners", async () => {
    await profile.saveGoal("asha", goal);
    await profile.saveDetails({ id: "asha", name: "Asha Rao" }, details);
    await profile.addQuestion("asha", { type: "hr", text: "Can you work at night?" });
    fake.gemini = () => write(12);
    await profile.createQuestions("asha");
    await profile.createQuestions("asha");
    const mine = (await profile.readQuestions("asha")).filter((q) => q.source !== "starter");
    expect(mine).toHaveLength(13);
    expect(await profile.readQuestions("ravi")).toHaveLength(60);
    const own = mine.find((q) => q.source === "own")!;
    await profile.removeQuestion("ravi", own.id);
    expect(await db().question.count({ where: { id: own.id } })).toBe(1);
    await profile.removeQuestion("asha", own.id);
    expect(await db().question.count({ where: { id: own.id } })).toBe(0);
  });
  it("explains mistakes in the goal", () => {
    const bad = profile.goalInput.safeParse({ targetRole: " ", interviewDate: "2020-01-01", dailyMinutes: "45" });
    expect(bad.error?.issues.map((i) => i.path[0]).toSorted()).toEqual(["dailyMinutes", "interviewDate", "targetRole"]);
    expect(profile.goalInput.parse({ targetRole: "AI engineer", interviewDate: "", dailyMinutes: "30" }).dailyMinutes).toBe(30);
  });
});
