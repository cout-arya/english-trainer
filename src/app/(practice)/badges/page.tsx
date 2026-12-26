import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { BadgeList } from "@/components/quests/badge-list";
import { requireUser } from "@/lib/accounts/user";
import { readBadges } from "@/lib/quests/badges";
import { openGame, readAchievements } from "@/lib/quests/store";
import { learnerToday } from "@/lib/today";

export const metadata: Metadata = { title: "Badges" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">Badges</h1>
      <p className="mt-4 max-w-[60ch] text-lg">You earn these by speaking and by coming back, not by being perfect.</p>
      <Suspense fallback={<p className="mt-6 text-lg">Opening your badges.</p>}>
        <Badges />
      </Suspense>
    </main>
  );
}

async function Badges() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const badges = readBadges(await readAchievements(user.id, await openGame(user.id, await learnerToday())));
  const [earned, left] = [badges.filter((b) => b.earned), badges.filter((b) => !b.earned)];
  return (
    <>
      <section aria-labelledby="earned" className="mt-10">
        <h2 id="earned" className="font-display text-3xl font-semibold">{earned.length} of {badges.length} earned</h2>
        {earned.length ? <BadgeList badges={earned} /> : <p className="mt-3 text-lg">Your first talk earns your first badge.</p>}
      </section>
      {left.length > 0 && (
        <section aria-labelledby="left" className="mt-14">
          <h2 id="left" className="font-display text-3xl font-semibold">Still to earn</h2>
          <BadgeList badges={left} />
        </section>
      )}
      <Link href="/quests" className="btn-quiet mt-12 inline-flex items-center">Back to quests</Link>
    </>
  );
}
