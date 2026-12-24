import { describe, expect, it } from "vitest";
import { DRILLS } from "@/lib/drills";
import { addDays, doneToday, EMPTY, isDue, mixUpRate, pickSession, recordResult, type Progress } from "@/lib/review";

const DAY = "2026-12-30";
const [a, b, c] = DRILLS.map((d) => d.id);
const miss = (p: Progress, id: string, day: string) => recordResult(p, id, "swapped", ["swapped", "clear"], day);
const pass = (p: Progress, id: string, day: string) => recordResult(p, id, "clear", ["clear", "clear"], day);
const doubt = (p: Progress, id: string, day: string) => recordResult(p, id, "unsure", ["unsure", "clear"], day);

describe("days", () => {
  it("crosses months, years and leap days", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
});

describe("review queue", () => {
  it("brings a missed drill back the next day", () => {
    const p = miss(EMPTY, a, DAY);
    expect(isDue(p, a, DAY)).toBe(false);
    expect(isDue(p, a, addDays(DAY, 1))).toBe(true);
    expect(pickSession(DRILLS, p, addDays(DAY, 1), 8)[0]).toBe(a);
  });
  it("keeps the review when a retry on the same day is clear", () => {
    const p = pass(miss(EMPTY, a, DAY), a, DAY);
    expect(p.drills[a].dueOn).toBe(addDays(DAY, 1));
  });
  it("spaces correct reviews by 3 and 7 days, then lets the drill go", () => {
    let p = miss(EMPTY, a, DAY);
    p = pass(p, a, addDays(DAY, 1));
    expect(p.drills[a].dueOn).toBe(addDays(DAY, 4));
    p = pass(p, a, addDays(DAY, 4));
    expect(p.drills[a].dueOn).toBe(addDays(DAY, 11));
    p = pass(p, a, addDays(DAY, 11));
    expect(p.drills[a].dueOn).toBeNull();
  });
  it("starts again after a miss during review", () => {
    let p = pass(miss(EMPTY, a, DAY), a, addDays(DAY, 1));
    p = miss(p, a, addDays(DAY, 4));
    expect(p.drills[a]).toMatchObject({ dueOn: addDays(DAY, 5), streak: 0 });
  });
  it("does not move a review forward when practised early", () => {
    const p = pass(pass(miss(EMPTY, a, DAY), a, addDays(DAY, 1)), a, addDays(DAY, 2));
    expect(p.drills[a]).toMatchObject({ dueOn: addDays(DAY, 4), streak: 1 });
  });
  it("never counts an unsure result, and keeps a due drill due", () => {
    const tomorrow = addDays(DAY, 1);
    const p = doubt(miss(EMPTY, a, DAY), a, tomorrow);
    expect(isDue(p, a, tomorrow)).toBe(true);
    expect(p.days[tomorrow]).toBeUndefined();
    expect(pass(p, a, tomorrow).drills[a].dueOn).toBe(addDays(DAY, 4));
  });
  it("queues a drill missed later on a day it was first clear", () => {
    const p = miss(pass(EMPTY, a, DAY), a, DAY);
    expect(p.drills[a].dueOn).toBe(addDays(DAY, 1));
    expect(p.days[DAY]).toEqual({ clear: 2, swapped: 0 });
  });
});

describe("choosing a session", () => {
  it("starts with phrases in order", () => {
    expect(pickSession(DRILLS, EMPTY, DAY, 3)).toEqual([a, b, c]);
  });
  it("leaves out drills done today and drills waiting for a later review", () => {
    const p = pass(miss(EMPTY, a, DAY), b, DAY);
    expect(pickSession(DRILLS, p, DAY, 8)).not.toContain(b);
    const queued = pass(p, a, addDays(DAY, 1));
    expect(pickSession(DRILLS, queued, addDays(DAY, 2), DRILLS.length).at(-1)).toBe(a);
  });
  it("still finds drills when all were done today", () => {
    const p = DRILLS.reduce((all, d) => pass(all, d.id, DAY), EMPTY);
    expect(doneToday(p, DAY)).toBe(DRILLS.length);
    expect(pickSession(DRILLS, p, DAY, 8)).toHaveLength(8);
  });
});

describe("mix-up rate", () => {
  it("counts only the first result each day", () => {
    const p = pass(miss(EMPTY, a, DAY), a, DAY);
    expect(p.days[DAY]).toEqual({ clear: 1, swapped: 1 });
    expect(mixUpRate(p.days[DAY])).toBe(0.5);
    expect(mixUpRate({ clear: 0, swapped: 0 })).toBeNull();
  });
});
