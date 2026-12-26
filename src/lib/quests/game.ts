import type { Day } from "@/lib/review";
import { dayFrom, dayNumber, weekNumber } from "./days";
import { challengeFor, emptyDay, isDone, practised, questsDone, questsFor, type Challenge, type DayFacts, type Quest } from "./quests";

/** Quests began on this day. Speaking before it still earns points. */
export const FIRST_QUEST_DAY: Day = "2026-12-26";

/** Speaking earns the most, and a wrong answer costs nothing. */
export const POINTS = { minute: 10, puzzle: 2, quest: 20, challenge: 100 };

/** One missed day is forgiven in any 7 days. */
const REST_EVERY = 7;

export type DayMark = { day: Day; mark: "practised" | "rest" | "missed" | "open" };

export type Streak = {
  /** Days practised in a row. A rest day keeps the streak but adds nothing. */
  now: number;
  best: number;
  /** Whether missing today would end it. */
  atRisk: boolean;
  /** The last 7 days, ending today. Today stays open until there is some practice. */
  week: DayMark[];
};

export function readStreak(days: DayFacts[], today: Day): Streak {
  const active = new Set(days.filter(practised).map((f) => dayNumber(f.day)));
  const end = dayNumber(today);
  let [now, best] = [0, 0];
  let rest: number | null = null;
  const marks = new Map<number, DayMark["mark"]>();
  for (let day = Math.min(end - REST_EVERY + 1, ...active); day <= end; day++) {
    if (active.has(day)) {
      now++;
      best = Math.max(best, now);
      marks.set(day, "practised");
    } else if (day === end) {
      marks.set(day, "open");
    } else if (now && (rest === null || day - rest >= REST_EVERY)) {
      rest = day;
      marks.set(day, "rest");
    } else {
      now = 0;
      rest = null;
      marks.set(day, "missed");
    }
  }
  const week = Array.from({ length: 7 }, (_, i) => end - 6 + i).map((day) => ({ day: dayFrom(day), mark: marks.get(day)! }));
  return { now, best, atRisk: now > 0 && !active.has(end) && rest !== null && end - rest < REST_EVERY, week };
}

export type Level = {
  number: number;
  /** Points since this level began, and how many it needs. */
  into: number;
  needs: number;
};

/** Points at which a level begins. Each level needs 50 more than the one before. */
const startOf = (level: number) => 25 * (level - 1) * (level + 2);

export function levelFor(points: number): Level {
  let number = 1;
  while (points >= startOf(number + 1)) number++;
  return { number, into: points - startOf(number), needs: startOf(number + 1) - startOf(number) };
}

export type Progress = { done: number; finished: boolean };

export type Game = {
  streak: Streak;
  points: number;
  level: Level;
  today: DayFacts;
  quests: (Quest & Progress)[];
  challenge: Challenge & Progress;
  totals: Totals;
};

/** Things that badges are given for. */
export type Totals = {
  speechMs: number;
  puzzles: number;
  bestStreak: number;
  /** Days on which all three quests were finished. */
  fullDays: number;
  challenges: number;
};

/** Points of one day, without the weekly challenge. */
export const pointsOf = (f: DayFacts): number =>
  Math.floor((f.speechMs / 60_000) * POINTS.minute) +
  f.puzzles * POINTS.puzzle +
  (f.day >= FIRST_QUEST_DAY ? questsDone(f) * POINTS.quest : 0);

/** Works out everything from the days themselves, so nothing can be counted twice. */
export function readGame(days: DayFacts[], today: Day): Game {
  const facts = days.find((f) => f.day === today) ?? emptyDay(today);
  const since = days.filter((f) => f.day >= FIRST_QUEST_DAY);
  const weeks = [...Map.groupBy(since, (f) => weekNumber(f.day)).values()];
  const challenges = weeks.filter((week) => isWon(challengeFor(week[0].day), week)).length;
  const points = days.reduce((total, f) => total + pointsOf(f), 0) + challenges * POINTS.challenge;
  const streak = readStreak(days, today);

  const challenge = challengeFor(today);
  const thisWeek = since.filter((f) => weekNumber(f.day) === weekNumber(today));
  return {
    streak,
    points,
    level: levelFor(points),
    today: facts,
    quests: questsFor(today).map((quest) => ({ ...quest, done: quest.measure(facts), finished: isDone(quest, facts) })),
    challenge: { ...challenge, done: challenge.measure(thisWeek), finished: isWon(challenge, thisWeek) },
    totals: {
      speechMs: days.reduce((total, f) => total + f.speechMs, 0),
      puzzles: days.reduce((total, f) => total + f.puzzles, 0),
      bestStreak: streak.best,
      fullDays: since.filter((f) => questsDone(f) === questsFor(f.day).length).length,
      challenges,
    },
  };
}

const isWon = (challenge: Challenge, week: DayFacts[]) => challenge.measure(week) >= challenge.target;
