import type { DayMark, Streak as StreakData } from "@/lib/quests/game";
import { showDay } from "@/lib/talk/show";

const MARKS: Record<DayMark["mark"], { sign: string; says: string; look: string }> = {
  practised: { sign: "✓", says: "practised", look: "bg-ess text-white" },
  rest: { sign: "–", says: "rest day", look: "bg-interview-soft" },
  missed: { sign: "", says: "no practice", look: "border-2 border-line" },
  open: { sign: "", says: "not practised yet", look: "border-3 border-ess" },
};

export const streakName = (days: number) => `${days} ${days === 1 ? "day" : "days"} in a row`;

function advice({ now, atRisk, week }: StreakData): string {
  if (week.at(-1)!.mark === "practised") return "You practised today. Come back tomorrow to add another day.";
  if (!now) return "Speak in a talk, or finish 5 puzzles, to begin a streak today.";
  if (atRisk) return "You have used your rest day, so practise today to keep your streak.";
  return `Practise today to make it ${now + 1}.`;
}

/** The streak, and what happened on each of the last 7 days. */
export const Streak = ({ streak }: { streak: StreakData }) => (
  <section aria-labelledby="streak">
    <h2 id="streak" className="font-display text-3xl font-bold">{streakName(streak.now)}</h2>
    <ol className="mt-4 grid max-w-sm grid-cols-7 gap-1.5" aria-label="Last 7 days">
      {streak.week.map(({ day, mark }) => (
        <li key={day} className="text-center">
          <span aria-hidden className={`grid aspect-square place-items-center rounded-xl font-bold ${MARKS[mark].look}`}>{MARKS[mark].sign}</span>
          <span aria-hidden className="mt-1 block text-[0.9375rem] text-soft">{showDay(day).slice(0, 3)}</span>
          <span className="sr-only">{showDay(day)}: {MARKS[mark].says}</span>
        </li>
      ))}
    </ol>
    <p className="mt-3 max-w-[40ch]">{advice(streak)}</p>
  </section>
);
