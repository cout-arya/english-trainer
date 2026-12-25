import { describe, expect, it } from "vitest";
import { checkQuestions } from "@/lib/ai/write-questions";
import { BASELINE_STEPS, isComplete, readMeasures, type BaselineAttempt } from "@/lib/baseline";
import { removeContacts } from "@/lib/contacts";
import { plainText, QUESTION_TYPES, STARTER_QUESTIONS } from "@/lib/questions";
import { DEFAULT_FILLERS, measureSpeech, perMinute } from "@/lib/speech/metrics";

/** Turns "word 0.5 word" into timed words. A number is a silent gap in seconds. */
function speech(script: string) {
  let at = 0;
  return script.split(" ").flatMap((part) => {
    if (/^[\d.]+$/.test(part)) {
      at += Number(part);
      return [];
    }
    const word = { word: part, start: at, end: at + 0.3 };
    at += 0.3;
    return [word];
  });
}

describe("speech numbers", () => {
  it("counts pauses, fillers, repeats and words", () => {
    const said = speech("I built um 1.6 the the app 0.9 basically it works 2.5 you know it is fast");
    expect(measureSpeech(said, DEFAULT_FILLERS)).toMatchObject({ words: 13, longPauses: 2, fillers: 3, repeats: 1 });
  });
  it("leaves out silence before the first word and after the last", () => {
    expect(measureSpeech(speech("5 hello there 9"), [])).toMatchObject({ speechMs: 600, longPauses: 0 });
  });
  it("does not count a pause of exactly one second", () => {
    const words = [{ word: "a", start: 0, end: 1 }, { word: "b", start: 2, end: 3 }];
    expect(measureSpeech(words, []).longPauses).toBe(0);
  });
  it("accepts correct doubles and ignores punctuation and capitals", () => {
    expect(measureSpeech(speech("I know that that is very very good"), []).repeats).toBe(0);
    expect(measureSpeech(speech("The, the Basically, yes"), ["basically"])).toMatchObject({ repeats: 1, fillers: 1 });
  });
  it("handles silence", () => {
    expect(measureSpeech([], DEFAULT_FILLERS)).toEqual({ speechMs: 0, words: 0, longPauses: 0, fillers: 0, repeats: 0 });
    expect(perMinute(3, 0)).toBe(0);
  });
});

describe("removing contact details", () => {
  const clean = (text: string) => removeContacts(text, "Asha Rao");
  it("removes contact details and says what they were", () => {
    const { text, removed } = clean(
      "ASHA RAO\nasha.rao+jobs@mail.co.in | +91 98765 43210 | linkedin.com/in/asharao | https://asha.dev\n12 MG Road, Pune - 411001\nBuilt a food app with React",
    );
    expect(text).toBe("Built a food app with React");
    expect(removed.toSorted()).toEqual(["address", "email", "link", "name", "phone number"]);
  });
  it.each(["Meera Shah", "MEERA K. SHAH", "Name: Meera Shah", "Meera Shah | meera@x.com"])("removes a different name at the top: %s", (top) => {
    const { text, removed } = clean(`${top}\nBuilt an app. Meera Shah led the team.`);
    expect(removed).toContain("name");
    expect(text).not.toMatch(/meera.*shah(?! led)/i);
    expect(text).toContain("Built an app.");
  });
  it.each(["Software Developer", "Final Year Student", "Profile Summary", "Built Payments Fast"])("does not break a resume that starts: %s", (top) => {
    expect(clean(`${top}\nReact and Node.js`).text).toContain("React and Node.js");
  });
  it("keeps a job title on the first line", () => {
    expect(clean("Software Developer\nReact").removed).toEqual([]);
  });
  it.each(["9876543210", "+91-9876543210", "098765 43210", "(987) 654-3210", "+91 9876 543 210"])("removes the number %s", (number) => {
    expect(clean(`Call ${number} now`).text).not.toMatch(/\d{3}/);
  });
  it.each([
    "Intern, June 2023 - August 2023",
    "2019-2021 2021-2023 B.Tech, CGPA 8.45",
    "Handled 100000 requests a day and 250,000 rows",
    "Improved speed by 40%, for 12000 users in 2024",
    "Address validation service in Node.js",
  ])("keeps the fact: %s", (fact) => {
    expect(clean(fact)).toEqual({ text: fact, removed: [] });
  });
});

describe("questions", () => {
  it("has 60 different starter questions, in the planned mix", () => {
    expect(STARTER_QUESTIONS).toHaveLength(60);
    expect(new Set(STARTER_QUESTIONS.map((q) => plainText(q.text))).size).toBe(60);
    expect(QUESTION_TYPES.map((t) => STARTER_QUESTIONS.filter((q) => q.type === t).length)).toEqual([20, 20, 10, 10]);
  });
  it("keeps only questions that quote their source and are new", () => {
    const sources = { resume: "Built a cart in Node.js for 200 users.", job: "Write REST APIs" };
    const q = (text: string, quote: string, source: "resume" | "job" = "resume") => ({ type: "project" as const, text, quote, source });
    const kept = checkQuestions(
      [
        q("How did you build the cart?", "cart in Node.js"),
        q("How did you build the CART", "cart in Node.js"),
        q("How did you use Kubernetes?", "Kubernetes cluster"),
        q("How do you design an API?", "REST APIs", "job"),
        q("What did the users say?", "REST APIs"),
        q("Why hire you?", ""),
        q("Already there?", "200 users"),
        q(Array(31).fill("long").join(" "), "200 users"),
      ],
      sources,
      ["Already there"],
    );
    expect(kept.map((k) => k.text)).toEqual(["How did you build the cart?", "How do you design an API?"]);
  });
});

describe("baseline", () => {
  const answer = (over: Partial<BaselineAttempt>): BaselineAttempt => ({
    step: "answer-1", prompt: "Q", transcript: "T", speechMs: 60_000, words: 100, longPauses: 4, fillers: 6, repeats: 0, covered: true, ...over,
  });
  it("starts with everyday talk", () => {
    expect(BASELINE_STEPS.map((s) => s.id)).toEqual(["everyday", "passage", "answer-1", "answer-2"]);
  });
  it("counts an answer as complete only from 60 to 90 seconds and on the question", () => {
    expect([59_999, 60_000, 90_000, 90_001].map((speechMs) => isComplete({ covered: true, speechMs }))).toEqual([false, true, true, false]);
    expect(isComplete({ covered: false, speechMs: 70_000 })).toBe(false);
  });
  it("gives all five measures a value, using answers but not the passage", () => {
    const measures = readMeasures({
      finishedAt: "", activeDays: 1, sounds: { swapped: 0, total: 0 },
      attempts: [answer({}), answer({ speechMs: 30_000, words: 20, longPauses: 5, fillers: 0 }), answer({ covered: null, longPauses: 99, fillers: 99, words: 120 })],
    });
    expect(measures.map((m) => m.value)).toEqual(["6 a minute", "4 a minute", "80 words a minute", "1 of 2", "1 day in the last week"]);
    expect(measures.map((m) => m.target)).toEqual(["3 a minute or lower", "2 a minute or lower", "100 words a minute", "8 out of 10", "5 days a week"]);
  });
  it("still shows S and SH for the first tests, which had them", () => {
    const measures = readMeasures({ finishedAt: "", activeDays: 0, sounds: { swapped: 4, total: 20 }, attempts: [answer({})] });
    expect(measures.at(-1)).toMatchObject({ id: "sounds", value: "20% (4 of 20 sounds)" });
  });
});
