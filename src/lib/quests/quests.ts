import type { Day } from "@/lib/review";
import { showLength } from "@/lib/talk/show";
import { TOPICS } from "@/lib/talk/topics";
import { dayNumber, weekNumber } from "./days";
import { wordFor } from "./words";

/** Everything one learner did on one day, counted from what was saved. */
export type DayFacts = {
  day: Day;
  /** How many times the learner spoke. */
  answers: number;
  /** Time spent speaking, without the partner's part. */
  speechMs: number;
  /** The longest single answer. */
  longestMs: number;
  /** Answers given in interviews and timed rounds. */
  interview: number;
  /** Topics of the everyday talks. */
  topics: string[];
  /** Whether the word of the day was said. */
  usedWord: boolean;
  puzzles: number;
  /** Whether an S and SH phrase was practised. */
  drilled: boolean;
};

export const emptyDay = (day: Day): DayFacts => ({
  day, answers: 0, speechMs: 0, longestMs: 0, interview: 0, topics: [], usedWord: false, puzzles: 0, drilled: false,
});

export type Quest = {
  id: string;
  name: string;
  hint: string;
  target: number;
  /** How far the learner is, as in "1 of 5 puzzles". */
  show: (done: number) => string;
  /** Where to do it. */
  href: string;
  action: string;
  measure: (facts: DayFacts) => number;
};

/** Puzzles in one set. A full set also counts as a day of practice. */
export const SET_SIZE = 5;
const SPEAK_MS = 3 * 60_000;
const LONG_MS = 40_000;

const speak: Quest = {
  id: "speak",
  name: "Speak for 3 minutes",
  hint: "Talks, interviews and timed rounds all count. Only your own speaking time is counted.",
  target: SPEAK_MS,
  show: (done) => `${showLength(done)} of 3 min`,
  href: "/talk",
  action: "Start talking",
  measure: (f) => f.speechMs,
};

const solve: Quest = {
  id: "puzzles",
  name: `Finish ${SET_SIZE} puzzles`,
  hint: "Some are made from your own mistakes.",
  target: SET_SIZE,
  show: (done) => `${done} of ${SET_SIZE} puzzles`,
  href: "/puzzles",
  action: "Start puzzles",
  measure: (f) => f.puzzles,
};

const useWord = (day: Day): Quest => {
  const { word, meaning, example } = wordFor(day);
  return {
    id: "word",
    name: `Use the word “${word}”`,
    hint: `It means: ${meaning}. For example: “${example}” Say it in any talk or interview today.`,
    target: 1,
    show: (done) => (done ? "You used it" : "Not used yet"),
    href: "/talk",
    action: "Start talking",
    measure: (f) => Number(f.usedWord),
  };
};

const long: Quest = {
  id: "long",
  name: "Give one long answer",
  hint: "Speak for 40 seconds or more before you stop. Say what happened, how you felt and why.",
  target: LONG_MS,
  show: (done) => `Longest so far: ${showLength(done)} of 40`,
  href: "/talk",
  action: "Start talking",
  measure: (f) => f.longestMs,
};

const interview: Quest = {
  id: "interview",
  name: "Answer an interview question",
  hint: "One answer in a mock interview or in three rounds is enough.",
  target: 1,
  show: (done) => (done ? "Answered" : "Not answered yet"),
  href: "/interview",
  action: "Open interviews",
  measure: (f) => f.interview,
};

/** The topic of a day that asks for one. */
const topicOn = (day: Day) => TOPICS[Math.floor(dayNumber(day) / 6) % TOPICS.length];

const topicOf = (day: Day): Quest => {
  const topic = topicOn(day);
  return {
    id: "topic",
    name: `Talk about: ${topic.name}`,
    hint: `${topic.hint}.`,
    target: 1,
    show: (done) => (done ? "Talked about it" : "Not yet"),
    href: "/talk",
    action: "Choose this topic",
    measure: (f) => Number(f.topics.includes(topic.id)),
  };
};

/** The third quest changes every day. The word comes every second day. */
const THIRD = [useWord, () => long, useWord, () => interview, useWord, topicOf];

/**
 * The three quests of a day. They depend only on the date, so what a learner
 * finished can always be counted again. Changing them changes past points.
 */
export const questsFor = (day: Day): Quest[] => [speak, solve, THIRD[dayNumber(day) % THIRD.length](day)];

/** The topic that today's third quest asks for, if it asks for one. */
export const askedTopic = (day: Day) => (questsFor(day)[2].id === "topic" ? topicOn(day) : null);

export const isWordDay = (day: Day) => dayNumber(day) % 2 === 0;

export const isDone = (quest: Pick<Quest, "target" | "measure">, facts: DayFacts) => quest.measure(facts) >= quest.target;

export const questsDone = (facts: DayFacts) => questsFor(facts.day).filter((quest) => isDone(quest, facts)).length;

export type Challenge = {
  id: string;
  name: string;
  target: number;
  show: (done: number) => string;
  /** Adds up the days of one week. */
  measure: (days: DayFacts[]) => number;
};

const sum = (days: DayFacts[], value: (f: DayFacts) => number) => days.reduce((total, f) => total + value(f), 0);

/** Spoke, finished a set of puzzles, or practised S and SH. */
export const practised = (f: DayFacts) => f.answers > 0 || f.puzzles >= SET_SIZE || f.drilled;

const CHALLENGES: Challenge[] = [
  {
    id: "minutes",
    name: "Speak for 20 minutes in total",
    target: 20 * 60_000,
    show: (done) => `${showLength(done)} of 20 min`,
    measure: (days) => sum(days, (f) => f.speechMs),
  },
  {
    id: "days",
    name: "Practise on 5 days",
    target: 5,
    show: (done) => `${done} of 5 days`,
    measure: (days) => days.filter(practised).length,
  },
  {
    id: "quests",
    name: "Finish 12 daily quests",
    target: 12,
    show: (done) => `${done} of 12 quests`,
    measure: (days) => sum(days, questsDone),
  },
  {
    id: "puzzles",
    name: "Finish 30 puzzles",
    target: 30,
    show: (done) => `${done} of 30 puzzles`,
    measure: (days) => sum(days, (f) => f.puzzles),
  },
];

/** One bigger goal for a week, from Monday to Sunday. */
export const challengeFor = (day: Day): Challenge => CHALLENGES[weekNumber(day) % CHALLENGES.length];
