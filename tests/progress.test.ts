import { describe, expect, it } from "vitest";
import { countdown } from "@/lib/interview/countdown";
import { askedTopic, questsFor } from "@/lib/quests/quests";
import { addDays } from "@/lib/review";
import type { Mistake } from "@/lib/talk/report";
import { habits, splitPraise } from "@/lib/talk/summary";
import { readTrends, workOnNext, type Spoken } from "@/lib/trends";

const TODAY = "2026-12-27";

describe("days until the interview", () => {
  const after = (days: number, done = 0) => countdown(addDays(TODAY, days), TODAY, done);

  it("asks for more practice as the day comes closer, and for rest at the end", () => {
    expect([40, 22, 21, 8, 7, 3].map((days) => after(days).goal!.target)).toEqual([1, 1, 2, 2, 3, 3]);
    expect([2, 1, 0].map((days) => after(days).goal)).toEqual([null, null, null]);
    expect(after(1)).toMatchObject({ days: 1, title: "1 day to go" });
    expect(after(1).advice).toContain("rest");
    expect(after(0).title).toBe("Your interview is today");
  });

  it("never counts past the goal", () => {
    expect(after(10, 5).goal).toEqual({ target: 2, done: 2 });
    expect(after(10, 5).advice).toContain("enough");
    expect(after(30, 0).advice).toContain("1 practice interview every");
    expect(after(3, 1).advice).toBe("Do 2 more practice interviews before the day.");
  });

  it("asks for a date when there is none, or when it has passed", () => {
    expect(countdown(null, TODAY, 0)).toMatchObject({ days: null, title: "When is your interview?" });
    expect(after(-1)).toMatchObject({ days: null, title: "How did it go?" });
  });
});

describe("numbers over time", () => {
  const minute = { speechMs: 60_000, words: 120, longPauses: 0, fillers: 0, repeats: 0, mistakes: 0 };
  const spoken = (all: Partial<Spoken>[]): Spoken[] => all.map((one, i) => ({ id: `t${i}`, day: addDays(TODAY, i), name: "Food", ...minute, ...one }));
  const byId = (trends: ReturnType<typeof readTrends>, id: string) => trends.find((t) => t.id === id)!;

  it("weighs the last three talks by their length", () => {
    const pauses = byId(readTrends(spoken([{ longPauses: 9 }, { longPauses: 6 }, { longPauses: 0 }, { longPauses: 0, speechMs: 240_000 }]), null), "pauses");
    expect(pauses).toMatchObject({ start: 9, now: 1, change: "better", distance: 0 });
    expect(pauses.points.map((p) => p.value)).toEqual([9, 6, 0, 0]);
  });

  it("starts from the baseline test when there is one, except for mistakes, which it does not count", () => {
    const [baseline] = spoken([{ longPauses: 5, mistakes: null }]);
    const trends = readTrends(spoken([{ longPauses: 8, mistakes: 12 }, { longPauses: 8, mistakes: 6 }]), baseline);
    expect(byId(trends, "pauses")).toMatchObject({ start: 5, now: 8, change: "worse" });
    expect(byId(trends, "mistakes")).toMatchObject({ start: 10, now: 7.5, change: "better" });
  });

  it("treats speech that is too slow and too fast as away from the aim", () => {
    const speed = (words: number) => byId(readTrends(spoken([{ words }]), null), "speed").distance;
    expect(speed(50)).toBeCloseTo(0.5);
    expect(speed(120)).toBe(0);
    expect(speed(204)).toBeCloseTo(0.2);
  });

  it("chooses the measure furthest from its aim, or none when all are reached", () => {
    expect(workOnNext(readTrends(spoken([{ longPauses: 4, fillers: 9 }]), null))?.id).toBe("fillers");
    expect(workOnNext(readTrends(spoken([{}]), null))).toBeNull();
    expect(workOnNext(readTrends([], null))).toBeNull();
  });

  it("leaves talks without a report out of the mistakes", () => {
    const mistakes = byId(readTrends(spoken([{ mistakes: 6 }, { mistakes: null }]), null), "mistakes");
    expect(mistakes).toMatchObject({ now: 5, start: null, change: null });
    expect(mistakes.points).toHaveLength(1);
  });
});

describe("the top of a report", () => {
  it("uses the first sentence as a heading only when it is short", () => {
    expect(splitPraise("You spoke clearly. Your example was good!")).toEqual({ headline: "You spoke clearly.", rest: "Your example was good!" });
    expect(splitPraise("Well done")).toEqual({ headline: "", rest: "Well done" });
    expect(splitPraise(`${"long ".repeat(30)}end. More.`).headline).toBe("");
    expect(splitPraise("")).toEqual({ headline: "", rest: "" });
  });

  it("puts the most frequent mistakes first, each with its shortest example", () => {
    const m = (id: string, rule: string, better: string) => ({ id, rule, better, said: `not ${better}` }) as Mistake;
    const found = habits([m("a", "Articles", "the app"), m("b", "Past tense", "I went there yesterday"), m("c", "past tense", "I ate"), m("d", "Plurals", "two apps")], 2);
    expect(found).toEqual([
      { rule: "past tense", count: 2, said: "not I ate", better: "I ate", id: "c" },
      { rule: "articles", count: 1, said: "not the app", better: "the app", id: "a" },
    ]);
  });
});

it("knows the topic that today's quest asks for", () => {
  const days = Array.from({ length: 12 }, (_, i) => addDays(TODAY, i));
  for (const day of days) {
    const topic = askedTopic(day);
    expect(Boolean(topic)).toBe(questsFor(day)[2].id === "topic");
    if (topic) expect(questsFor(day)[2].name.toLowerCase()).toContain(topic.name.toLowerCase());
  }
  expect(days.some(askedTopic)).toBe(true);
});
