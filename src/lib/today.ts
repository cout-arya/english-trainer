import "server-only";
import { cookies } from "next/headers";
import { dayIn } from "@/lib/quests/days";
import type { Day } from "@/lib/review";

/** Today on the learner's own calendar. The browser says which time zone it is in. */
export async function learnerToday(): Promise<Day> {
  const zone = (await cookies()).get("zone")?.value;
  return dayIn(zone, new Date());
}
