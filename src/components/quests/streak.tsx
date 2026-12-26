import type { DayMark, Streak as StreakData } from "@/lib/quests/game";
import { showDay } from "@/lib/talk/show";

const MARKS: Record<DayMark["mark"], { sign: string; says: string; look: string }> = {
  practised: { sign: "✓", says: "practised", look: "border-ink bg-ink text-white" },
  rest: { sign: "–", says: "rest day", look: "border-ink bg-tint" },
  missed: { sign: "", says: "no practice", look: "border-line bg-white" },
  open: { sign: "", says: "not practised yet", look: "border-dashed border-ink bg-white" },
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
    <h2 id="streak" className="font-display text-4xl font-semibold">{streakName(streak.now)}</h2>
    <p className="mt-2 max-w-[46ch] text-lg">{advice(streak)}</p>
    <ol className="mt-5 flex gap-2 sm:gap-3" aria-label="Last 7 days">
      {streak.week.map(({ day, mark }) => (
        <li key={day} className="text-center">
          <span aria-hidden className={`grid size-9 place-items-center rounded-full border-2 font-bold sm:size-10 ${MARKS[mark].look}`}>
            {MARKS[mark].sign}
          </span>
          <span aria-hidden className="mt-1 block text-soft">{showDay(day).slice(0, 3)}</span>
          <span className="sr-only">{showDay(day)}: {MARKS[mark].says}</span>
        </li>
      ))}
    </ol>
    <p className="mt-3 text-soft">You can miss one day in any 7 and keep your streak. Your best is {streakName(streak.best)}.</p>
  </section>
);
