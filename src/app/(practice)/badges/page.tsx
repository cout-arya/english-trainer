import type { Metadata } from "next";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { Band, PageHead } from "@/components/look/band";
import { BadgeList } from "@/components/quests/badge-list";
import { ProgressNav } from "@/components/shell/section-nav";
import { requireUser } from "@/lib/accounts/user";
import { readBadges } from "@/lib/quests/badges";
import { openGame, readAchievements } from "@/lib/quests/store";
import { learnerToday } from "@/lib/today";

export const metadata: Metadata = { title: "Badges" };

export default function Page() {
  return (
    <main>
      <PageHead title="Badges" tone="tint">You earn these by speaking and by coming back, not by being perfect.</PageHead>
      <Band className="pb-12 pt-7">
        <ProgressNav />
        <Suspense fallback={<p className="mt-7 text-lg">Opening your badges.</p>}>
          <Badges />
        </Suspense>
      </Band>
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
        <h2 id="earned" className="font-display text-3xl font-bold">{earned.length} of {badges.length} earned</h2>
        {earned.length ? <BadgeList badges={earned} /> : <p className="mt-3 text-lg">Your first talk earns your first badge.</p>}
      </section>
      {left.length > 0 && (
        <section aria-labelledby="left" className="mt-14">
          <h2 id="left" className="font-display text-3xl font-bold">Still to earn</h2>
          <BadgeList badges={left} />
        </section>
      )}
    </>
  );
}
