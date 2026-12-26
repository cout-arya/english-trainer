import { dayNumber } from "@/lib/quests/days";
import type { Day } from "@/lib/review";

export type Countdown = {
  /** Days left. `null` without a date, or once the date has passed. */
  days: number | null;
  title: string;
  advice: string;
  /** Practice interviews to do in 7 days, and how many are done. */
  goal: { target: number; done: number } | null;
};

/** The closer the interview, the more often to practise, until the last days. */
const PACE = [
  { from: 22, target: 1 },
  { from: 8, target: 2 },
  { from: 3, target: 3 },
];

const interviews = (count: number) => (count === 1 ? "practice interview" : "practice interviews");

function adviceFor(days: number, target: number, left: number): string {
  if (left <= 0) return "You have done enough practice interviews for these 7 days. Keep talking a little every day.";
  if (days <= 7) return `Do ${left} more ${interviews(left)} before the day.`;
  return `Do ${target} ${interviews(target)} every 7 days now.`;
}

/** What to do now, from the days left and the practice interviews of the last 7 days. */
export function countdown(date: Day | null, today: Day, done: number): Countdown {
  if (!date) {
    return {
      days: null,
      title: "When is your interview?",
      advice: "Add the date, and your plan here gets fuller as the day comes closer.",
      goal: null,
    };
  }
  const days = dayNumber(date) - dayNumber(today);
  if (days < 0) {
    return { days: null, title: "How did it go?", advice: "Your interview date has passed. Add the next one when you know it.", goal: null };
  }
  if (days === 0) {
    return { days, title: "Your interview is today", advice: "Speak slowly, answer first and then explain. You have practised for this.", goal: null };
  }
  const title = days === 1 ? "1 day to go" : `${days} days to go`;
  const pace = PACE.find(({ from }) => days >= from);
  if (!pace) return { days, title, advice: "Do one short, friendly interview to warm up. Then rest, and sleep well.", goal: null };
  const { target } = pace;
  return {
    days,
    title,
    advice: adviceFor(days, target, target - done),
    goal: { target, done: Math.min(done, target) },
  };
}
