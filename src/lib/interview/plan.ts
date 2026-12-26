import { plainText, QUESTION_TYPES, TYPE_NAMES, type Question, type QuestionType } from "@/lib/questions";
import type { Partner } from "@/lib/talk/topics";

export type Interviewer = Partner & {
  role: string;
  hint: string;
  /** How they behave. Written for the AI. */
  manner: string;
  /** Most follow-up questions about one answer. */
  followUps: number;
  hello: string;
  goodbye: string;
};

export const INTERVIEWERS: Interviewer[] = [
  {
    id: "nisha",
    name: "Nisha",
    role: "Friendly HR",
    hint: "Warm and patient. Good for a first try.",
    voice: "en-IN-AnanyaNeural",
    manner: "You are a warm, patient HR manager. You put people at ease and ask simple follow-up questions.",
    followUps: 1,
    hello: "Hello, I'm Nisha. Thank you for coming today. Take your time with each answer.",
    goodbye: "That was my last question. Thank you for talking with me today.",
  },
  {
    id: "rao",
    name: "Mr. Rao",
    role: "Strict manager",
    hint: "Serious and direct. Asks for reasons and results.",
    voice: "en-IN-KunalNeural",
    manner:
      "You are a serious, direct hiring manager who is hard to impress. You ask for reasons, numbers and results, and about the person's own part in the work. You are never rude or sarcastic.",
    followUps: 2,
    hello: "Good to meet you. I'm Mr. Rao, the hiring manager. Let's start.",
    goodbye: "Those are all my questions. Thank you for your time.",
  },
  {
    id: "farhan",
    name: "Farhan",
    role: "Technical lead",
    hint: "Curious about how things work and why you chose them.",
    voice: "en-IN-RehaanNeural",
    manner:
      "You are a curious, calm technical lead. You ask how something worked, why it was chosen, what went wrong and what they would change. You keep technical questions short and at the level of the answer.",
    followUps: 2,
    hello: "Hi, I'm Farhan. I lead the technical team here. Let's get started.",
    goodbye: "That is everything from my side. Thank you, it was good to hear about your work.",
  },
];

export const findInterviewer = (id: string) => INTERVIEWERS.find((i) => i.id === id);

export type InterviewType = "full" | QuestionType;

export const INTERVIEW_TYPES: { id: InterviewType; name: string; hint: string }[] = [
  { id: "full", name: "Full interview", hint: "A mix of every kind of question" },
  { id: "hr", name: TYPE_NAMES.hr, hint: "You, your goals and why you want the job" },
  { id: "behavioural", name: TYPE_NAMES.behavioural, hint: "Stories about what you did" },
  { id: "project", name: TYPE_NAMES.project, hint: "Your own work, in detail" },
  { id: "technical", name: TYPE_NAMES.technical, hint: "How things work" },
];

export const findType = (id: string) => INTERVIEW_TYPES.find((t) => t.id === id) ?? INTERVIEW_TYPES[0];

export const LENGTHS = [
  { id: "short", name: "Short", questions: 3, hint: "3 questions, about 7 minutes" },
  { id: "medium", name: "Medium", questions: 5, hint: "5 questions, about 12 minutes" },
  { id: "long", name: "Long", questions: 8, hint: "8 questions, about 20 minutes" },
];

export const findLength = (id: string) => LENGTHS.find((l) => l.id === id) ?? LENGTHS[0];

/** One planned question. The interviewer adds follow-ups of their own. */
export type Planned = { type: QuestionType; text: string };

const FULL: Record<number, QuestionType[]> = {
  3: ["hr", "project", "behavioural"],
  5: ["hr", "project", "technical", "behavioural", "hr"],
  8: ["hr", "project", "technical", "behavioural", "project", "technical", "behavioural", "hr"],
};
const INTRODUCTION = "Tell me about yourself.";

/**
 * Chooses the main questions. Ones not asked lately come first, and then ones
 * about the learner's own resume and job. `recent` is newest first.
 */
export function planQuestions(
  type: InterviewType,
  count: number,
  bank: Question[],
  recent: string[],
  random: () => number = Math.random,
): Planned[] {
  const types = type === "full" ? FULL[count] : Array.from({ length: count }, () => type);
  const lastAsked = new Map(recent.map((text, i) => [plainText(text), recent.length - i] as const).toReversed());
  const ranked = bank
    .map((q) => ({ ...q, asked: lastAsked.get(plainText(q.text)) ?? 0, starter: q.source === "starter" ? 1 : 0, luck: random() }))
    .sort((a, b) => a.asked - b.asked || a.starter - b.starter || a.luck - b.luck);
  const used = new Set<string>([plainText(INTRODUCTION)]);
  return types.map((wanted, i) => {
    // Almost every real interview opens with this one.
    if (i === 0 && wanted === "hr") return { type: wanted, text: INTRODUCTION };
    const next = ranked.find((q) => q.type === wanted && !used.has(plainText(q.text)))!;
    used.add(plainText(next.text));
    return { type: wanted, text: next.text };
  });
}

export const REPLIES = ["follow_up", "explain", "move_on", "stop"] as const;
/** What the AI wants to do after an answer. The rules below decide. */
export type Reply = { next: (typeof REPLIES)[number]; reaction: string; question: string };

/** Follow-ups and explanations together, so one question can never go on for ever. */
const MAX_EXTRAS = 3;

/** Tells the AI what it may still do with this question. */
export const choicesLeft = (interviewer: Interviewer, extras: number) =>
  extras >= MAX_EXTRAS
    ? 'There is no time left for this question. Choose "move_on".'
    : extras >= interviewer.followUps
      ? 'You have no follow-up questions left here. Choose "move_on", unless they asked you to explain.'
      : "Decide what to do next.";

/** Turns the AI's wish into the interviewer's next line, within the plan. */
export function nextLine(
  { interviewer, plan, at, extras }: { interviewer: Interviewer; plan: Planned[]; at: number; extras: number },
  reply: Reply,
): { text: string; question: number; last: boolean } {
  // A reaction must not ask anything, or the learner hears two questions.
  const reaction = (reply.reaction.match(/[^.!?…]+[.!?…]*/g) ?? []).filter((s) => !s.includes("?")).join("").trim();
  const say = (...parts: string[]) => parts.filter(Boolean).join(" ").replace(/\s+/g, " ");
  const question = reply.question.trim();
  // Asking a later question now would mean hearing it twice.
  const planned = plan.slice(at + 1).some((p) => plainText(question).includes(plainText(p.text)));
  const allowed =
    question &&
    !planned &&
    ((reply.next === "follow_up" && extras < interviewer.followUps) || (reply.next === "explain" && extras < MAX_EXTRAS));
  if (reply.next === "stop") return { text: reaction || interviewer.goodbye, question: at, last: true };
  if (allowed) return { text: say(reaction, question), question: at, last: false };
  const next = plan[at + 1];
  return next
    ? { text: say(reaction, next.text), question: at + 1, last: false }
    : { text: say(reaction, interviewer.goodbye), question: at, last: true };
}

export const COVERED = ["fully", "partly", "no"] as const;
export type Covered = (typeof COVERED)[number];
export const COVERED_NAMES: Record<Covered, string> = {
  fully: "Answered fully",
  partly: "Partly answered",
  no: "Not answered yet",
};

/** Feedback on what was said, apart from the English. */
export type AnswerReview = {
  covered: Covered;
  /** What worked, or what an interviewer would still miss. */
  note: string;
  /** A better answer, using only the learner's own facts. "…" marks a gap to fill. Can be empty. */
  stronger: string;
};
export type Fix = {
  question: number;
  title: string;
  quote: string;
  why: string;
  /** Empty when nothing true could be suggested. */
  instead: string;
};
export type InterviewReview = {
  /** By question number. Questions that were never reached are missing. */
  answers: Record<string, AnswerReview>;
  fixes: Fix[];
};

/** How a new try compares with the first answer. */
export type Comparison = { better: string[]; next: string };

/** The answer that shows a question best: the longest one, not "Sorry, what?". */
export function mainAnswer<T extends { speaker: string; question: number | null; speechMs: number }>(
  turns: T[],
  question: number,
): T | undefined {
  return turns
    .filter((t) => t.speaker === "learner" && t.question === question)
    .reduce<T | undefined>((best, t) => (best && best.speechMs >= t.speechMs ? best : t), undefined);
}

export const isQuestionType = (type: string): type is QuestionType => (QUESTION_TYPES as readonly string[]).includes(type);
