import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { Band, PageHead } from "@/components/look/band";
import { TrendChart } from "@/components/progress/trend-chart";
import { BadgeList } from "@/components/quests/badge-list";
import { Bar } from "@/components/quests/bar";
import { Streak } from "@/components/quests/streak";
import { ProgressNav } from "@/components/shell/section-nav";
import { TalkList } from "@/components/talk/talk-list";
import { requireUser } from "@/lib/accounts/user";
import { nextBadges, readBadges } from "@/lib/quests/badges";
import { POINTS } from "@/lib/quests/game";
import { openGame, readAchievements } from "@/lib/quests/store";
import { showLength } from "@/lib/talk/show";
import { pastTalks } from "@/lib/talk/store";
import { learnerToday } from "@/lib/today";
import { readTrends, workOnNext, type Trend } from "@/lib/trends";
import { readSpoken, readStart } from "@/lib/trends-store";

export const metadata: Metadata = {
  title: "Progress",
  description: "How your speaking has changed since you began.",
};

export default function Page() {
  return (
    <main>
      <PageHead title="Your progress" tone="tint">These numbers are counted from your recordings, so nobody is guessing.</PageHead>
      <Band className="pt-7"><ProgressNav /></Band>
      <Suspense fallback={<Band className="pb-12"><p className="text-lg">Adding up your practice.</p></Band>}>
        <Progress />
      </Suspense>
    </main>
  );
}

const CHANGES: Record<NonNullable<Trend["change"]>, string> = {
  better: "Better than at the start",
  same: "About the same as at the start",
  worse: "Not as good as at the start yet",
};

async function Progress() {
  const user = await requireUser();
  if (!user) return <Band><NeedsAccount /></Band>;
  const [game, spoken, start, talks] = await Promise.all([
    learnerToday().then((today) => openGame(user.id, today)),
    readSpoken(user.id),
    readStart(user.id),
    pastTalks(user.id, { take: 4 }),
  ]);
  const badges = readBadges(await readAchievements(user.id, game));
  const { streak, points, level, totals } = game;
  const trends = readTrends(spoken, start);
  const next = workOnNext(trends);

  return (
    <>
      {next ? (
        <Band className="pt-2">
          <section aria-labelledby="next" className="rounded-lg bg-friend px-6 py-7 sm:px-9">
            <h2 id="next" className="font-bold">Work on this next</h2>
            <p className="mt-1 font-display text-[clamp(1.75rem,3.6vw,2.5rem)] font-extrabold leading-tight">
              {next.name}: {next.now} {next.unit}
            </p>
            <p className="mt-2 max-w-[60ch] text-lg">{next.advice} Aim for {next.aim}.</p>
            <Link href={next.href} className="btn mt-5 inline-flex items-center bg-ink">{next.action}</Link>
          </section>
        </Band>
      ) : spoken.length > 0 && (
        <Band className="pt-2"><p className="max-w-[60ch] text-xl font-bold">You have reached every aim. Try a strict interviewer or longer answers next.</p></Band>
      )}

      <Band className="py-12">
        <section aria-labelledby="numbers">
          <h2 id="numbers" className="font-display text-4xl font-extrabold">How your speaking has changed</h2>
          {spoken.length ? (
            <ul className="mt-7 grid gap-x-12 gap-y-11 md:grid-cols-2">
              {trends.map((trend) => (
                <li key={trend.id}>
                  <h3 className="font-display text-2xl font-bold">{trend.name}</h3>
                  <p className="mb-3">
                    {trend.now === null ? "No report yet." : <><strong>{trend.now} {trend.unit}</strong>. {trend.change && `${CHANGES[trend.change]}.`}</>}
                  </p>
                  {trend.points.length > 1 ? (
                    <TrendChart trend={trend} />
                  ) : (
                    <p className="max-w-[44ch] text-soft">A line appears here after two talks with a report.</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3 max-w-[60ch] text-lg">
              <p>Your numbers appear here after your first talk of 15 seconds or more.</p>
              <Link href="/talk" className="btn mt-5 inline-flex items-center bg-ink">Start talking</Link>
            </div>
          )}
          {spoken.length > 0 && (
            <div className="mt-11 overflow-x-auto">
              <table className="w-full text-left">
                <caption className="sr-only">Each number at the start, now, and the aim</caption>
                <thead>
                  <tr className="border-b-2 border-ink">
                    <th className="py-2.5 pr-5">What is counted</th>
                    <th className="py-2.5 pr-5">At the start</th>
                    <th className="py-2.5 pr-5">Last 3 talks</th>
                    <th className="py-2.5">Aim</th>
                  </tr>
                </thead>
                <tbody>
                  {trends.map((trend) => (
                    <tr key={trend.id} className="border-b border-line align-top">
                      <th scope="row" className="py-3 pr-5 font-normal">{trend.name}, {trend.unit}</th>
                      <td className="py-3 pr-5 font-bold">{trend.start ?? "Not counted"}</td>
                      <td className="py-3 pr-5 font-bold">{trend.now ?? "Not counted"}</td>
                      <td className="py-3">{trend.aim}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </Band>

      <Band tone="tint" className="grid gap-x-16 gap-y-10 py-12 md:grid-cols-2">
        <Streak streak={streak} />
        <section aria-labelledby="level">
          <h2 id="level" className="font-display text-3xl font-bold">Level {level.number}</h2>
          <p className="mb-3 mt-1">{points.toLocaleString("en-IN")} points. You have spoken for {showLength(totals.speechMs)} in total.</p>
          <div className="rounded-full bg-white p-1"><Bar done={level.into} target={level.needs} label={`Points towards level ${level.number + 1}`} /></div>
          <p className="mt-3 max-w-[48ch]">
            You get {POINTS.minute} points for each minute you speak, {POINTS.puzzle} for each puzzle, {POINTS.quest} for each quest and{" "}
            {POINTS.challenge} for the weekly goal. Your best streak is {streak.best} {streak.best === 1 ? "day" : "days"}. You can miss one day in any 7.
          </p>
        </section>
      </Band>

      <Band className="py-12">
        <section aria-labelledby="badges">
          <h2 id="badges" className="font-display text-3xl font-bold">Your next badges</h2>
          <BadgeList badges={nextBadges(badges, 3)} />
          <Link href="/badges" className="btn-quiet mt-6 inline-flex items-center">See all badges, {badges.filter((b) => b.earned).length} earned</Link>
        </section>
        {talks.length > 0 && (
          <section aria-labelledby="reports" className="mt-14">
            <h2 id="reports" className="font-display text-3xl font-bold">Your last reports</h2>
            <TalkList talks={talks} />
            <Link href="/reports" className="btn-quiet mt-6 inline-flex items-center">See all my reports</Link>
          </section>
        )}
      </Band>
    </>
  );
}
