import Link from "next/link";
import { getUser } from "@/lib/accounts/user";
import { openGame } from "@/lib/quests/store";
import { learnerToday } from "@/lib/today";
import { streakName } from "./streak";

/** One line about today, which leads to the quests. */
export async function QuestStrip() {
  const user = await getUser();
  if (!user) return null;
  const { streak, quests } = await openGame(user.id, await learnerToday());
  return (
    <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 text-lg">
      {streak.now > 0 && <strong>{streakName(streak.now)}</strong>}
      <span>{quests.filter((q) => q.finished).length} of {quests.length} quests done today</span>
      <Link href="/quests" className="inline-flex min-h-11 items-center underline underline-offset-4">See today&rsquo;s quests</Link>
    </p>
  );
}
