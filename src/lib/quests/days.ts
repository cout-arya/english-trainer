import type { Day } from "@/lib/review";

const DAY_MS = 86_400_000;

/** Days since 1970, so that days can be counted and compared. */
export const dayNumber = (day: Day): number => {
  const [year, month, date] = day.split("-").map(Number);
  return Date.UTC(year, month - 1, date) / DAY_MS;
};

export const dayFrom = (number: number): Day => new Date(number * DAY_MS).toISOString().slice(0, 10);

/** Weeks since 1970. Every week starts on Monday, and 1 January 1970 was a Thursday. */
export const weekNumber = (day: Day): number => Math.floor((dayNumber(day) + 3) / 7);

/** The learner's calendar day in their time zone, or on this computer when it is not known. */
export function dayIn(zone: string | undefined, now: Date): Day {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-CA").format(now);
  }
}
