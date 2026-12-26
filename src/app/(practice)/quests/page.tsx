import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { BadgeList } from "@/components/quests/badge-list";
import { Bar } from "@/components/quests/bar";
import { QuestList } from "@/components/quests/quest-list";
import { Streak } from "@/components/quests/streak";
import { requireUser } from "@/lib/accounts/user";
import { makePuzzles } from "@/lib/puzzles/store";
import { nextBadges, readBadges } from "@/lib/quests/badges";
import { POINTS } from "@/lib/quests/game";
import { openGame, readAchievements } from "@/lib/quests/store";
import { learnerToday } from "@/lib/today";

export const metadata: Metadata = {
  title: "Quests",
  description: "Three small things to do today, your streak and your points.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">Quests</h1>
      <p className="mt-4 max-w-[60ch] text-lg">
        Three small things to do today. Speaking earns the most points, and a
        mistake never costs you any.
      </p>
      <Suspense fallback={<p className="mt-6 text-lg">Counting your practice.</p>}>
        <Today />
      </Suspense>
    </main>
  );
}

async function Today() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const game = await openGame(user.id, await learnerToday());
  const badges = readBadges(await readAchievements(user.id, game));
  const { streak, points, level, quests, challenge } = game;
  const done = quests.filter((q) => q.finished).length;
  after(() => makePuzzles(user.id));

  return (
    <>
      <div className="mt-9 grid gap-x-16 gap-y-10 border-y-2 border-ink py-9 lg:grid-cols-[3fr_2fr]">
        <Streak streak={streak} />
        <section aria-labelledby="level">
          <h2 id="level" className="font-display text-4xl font-semibold">Level {level.number}</h2>
          <p className="mb-5 mt-2 text-lg" data-testid="points">{points.toLocaleString("en-IN")} {points === 1 ? "point" : "points"} so far</p>
          <Bar done={level.into} target={level.needs} label={`Points towards level ${level.number + 1}`} />
          <p className="mt-3 text-soft">{level.needs - level.into} more for level {level.number + 1}</p>
        </section>
      </div>

      <section aria-labelledby="today" className="mt-12">
        <h2 id="today" className="font-display text-3xl font-semibold">
          {done === quests.length ? "All three done today. Well done!" : `Today: ${done} of ${quests.length} done`}
        </h2>
        <QuestList quests={quests} />
      </section>

      <section aria-labelledby="week" className="mt-12 max-w-3xl">
        <h2 id="week" className="font-display text-3xl font-semibold">This week: {challenge.name}</h2>
        <p className="mb-4 mt-2 text-soft">One bigger goal from Monday to Sunday, for {POINTS.challenge} points.</p>
        <Bar done={challenge.done} target={challenge.target} label={challenge.name} />
        <p className="mt-2 text-lg font-bold">{challenge.finished ? "✓ Done for this week" : challenge.show(challenge.done)}</p>
      </section>

      <section aria-labelledby="badges" className="mt-12">
        <h2 id="badges" className="font-display text-3xl font-semibold">Your next badges</h2>
        <BadgeList badges={nextBadges(badges, 3)} />
        <Link href="/badges" className="btn-quiet mt-6 inline-flex items-center">
          See all badges, {badges.filter((b) => b.earned).length} earned
        </Link>
      </section>

      <p className="mt-12 max-w-[62ch] border-t border-line pt-6 text-soft">
        How points work: {POINTS.minute} for each minute you speak, {POINTS.puzzle} for each puzzle, {POINTS.quest} for
        each quest and {POINTS.challenge} for the weekly goal. They compare you only with yourself.
      </p>
    </>
  );
}
