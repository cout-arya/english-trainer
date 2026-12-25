import type { Drill } from "@/lib/drills";
import type { SoundResult } from "@/lib/speech/classify";

/** A calendar day on the learner's own clock, such as "2026-12-25". */
export type Day = string;

export type DrillProgress = {
  /** The last day the learner recorded this drill. */
  lastDay: Day;
  /** The last day a result counted. Only the first one each day does. */
  countedDay: Day | null;
  /** When a missed drill returns. `null` when it is not in the queue. */
  dueOn: Day | null;
  /** Reviews passed in a row since the last miss. */
  streak: number;
};

/** Sounds from counted results only, so retries do not hide the mistakes. */
export type DayTotals = { clear: number; swapped: number };

export type Progress = {
  drills: Record<string, DrillProgress>;
  days: Record<Day, DayTotals>;
};

export const EMPTY: Progress = { drills: {}, days: {} };

/** A missed drill returns the next day, then after 3 and 7 days once correct. */
const NEXT_DAY = 1;
const GAPS = [3, 7];

export const SESSION_SIZE = 8;

export function toDay(date: Date): Day {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function addDays(day: Day, count: number): Day {
  const [year, month, date] = day.split("-").map(Number);
  return toDay(new Date(year, month - 1, date + count));
}

/** Saves one recording's result. `sounds` holds the result for each S and SH. */
export function recordResult(
  progress: Progress,
  id: string,
  overall: SoundResult,
  sounds: SoundResult[],
  today: Day,
): Progress {
  const before = progress.drills[id];
  const drill: DrillProgress = {
    ...(before ?? { countedDay: null, dueOn: null, streak: 0 }),
    lastDay: today,
  };
  const save = (days = progress.days): Progress => ({
    drills: { ...progress.drills, [id]: drill },
    days,
  });

  if (overall === "unsure") return save();

  const firstToday = drill.countedDay !== today;
  if (overall === "swapped") {
    drill.dueOn = addDays(today, NEXT_DAY);
    drill.streak = 0;
  } else if (firstToday && drill.dueOn && drill.dueOn <= today) {
    const gap = GAPS[drill.streak];
    drill.dueOn = gap ? addDays(today, gap) : null;
    drill.streak = gap ? drill.streak + 1 : 0;
  }
  if (!firstToday) return save();

  drill.countedDay = today;
  const totals = progress.days[today] ?? { clear: 0, swapped: 0 };
  const count = (result: SoundResult) => sounds.filter((s) => s === result).length;
  return save({
    ...progress.days,
    [today]: {
      clear: totals.clear + count("clear"),
      swapped: totals.swapped + count("swapped"),
    },
  });
}

export const isDue = (progress: Progress, id: string, today: Day): boolean => {
  const dueOn = progress.drills[id]?.dueOn;
  return Boolean(dueOn && dueOn <= today);
};

export const doneToday = (progress: Progress, today: Day): number =>
  Object.values(progress.drills).filter((d) => d.lastDay === today).length;

/**
 * Chooses drills in this order: due for review, never tried, tried longest ago.
 * Drills waiting for a later review, or already done today, are used only when
 * nothing else is left.
 */
export function pickSession(
  drills: Drill[],
  progress: Progress,
  today: Day,
  size: number,
): string[] {
  const rank = (id: string): [number, string] => {
    const drill = progress.drills[id];
    if (!drill) return [1, ""];
    if (drill.lastDay === today) return [4, ""];
    if (isDue(progress, id, today)) return [0, drill.dueOn!];
    if (drill.dueOn) return [3, drill.dueOn];
    return [2, drill.lastDay];
  };
  return drills
    .map(({ id }) => ({ id, rank: rank(id) }))
    .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1].localeCompare(b.rank[1]))
    .slice(0, size)
    .map(({ id }) => id);
}

/** Share of sounds swapped, from 0 to 1, or `null` with no counted sounds. */
export function mixUpRate({ clear, swapped }: DayTotals): number | null {
  const total = clear + swapped;
  return total ? swapped / total : null;
}

/**
 * Joins progress from a browser into an account. The most recent record of each
 * drill wins, and the fuller record of each day. Merging twice changes nothing.
 */
export function mergeProgress(saved: Progress, added: Progress): Progress {
  const drills = { ...saved.drills };
  for (const [id, drill] of Object.entries(added.drills)) {
    if (!drills[id] || drill.lastDay > drills[id].lastDay) drills[id] = drill;
  }
  const days = { ...saved.days };
  const size = (totals: DayTotals) => totals.clear + totals.swapped;
  for (const [day, totals] of Object.entries(added.days)) {
    if (!days[day] || size(totals) > size(days[day])) days[day] = totals;
  }
  return { drills, days };
}
