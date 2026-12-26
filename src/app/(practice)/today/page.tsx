import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { Band } from "@/components/look/band";
import { FRIEND_BUTTON, INTERVIEW_BUTTON, Scene } from "@/components/look/scene";
import { Bar } from "@/components/quests/bar";
import { QuestList } from "@/components/quests/quest-list";
import { Streak } from "@/components/quests/streak";
import { QuickTalk } from "@/components/today/quick-talk";
import { getUser, requireUser } from "@/lib/accounts/user";
import { missingServices } from "@/lib/connected";
import { makePuzzles, openSet } from "@/lib/puzzles/store";
import { POINTS } from "@/lib/quests/game";
import { openGame } from "@/lib/quests/store";
import { learnerToday } from "@/lib/today";
import { readCountdown, suggestTalk } from "@/lib/today-store";

export const metadata: Metadata = {
  title: "Today",
  description: "Your plan for today, and the days left until your interview.",
};

export default function Page() {
  return (
    <main>
      <Scene
        friend={
          <Suspense fallback={<Link href="/talk" className={FRIEND_BUTTON}>Talk to a friend</Link>}>
            <TalkNow />
          </Suspense>
        }
        interview={<Link href="/interview" className={INTERVIEW_BUTTON}>Meet an interviewer</Link>}
      />
      <Suspense fallback={<Band><p className="text-lg">Making your plan for today.</p></Band>}>
        <Plan />
      </Suspense>
    </main>
  );
}

/** Starts a talk at once, or leads to the Talk page when something is missing. */
async function TalkNow() {
  const user = await getUser();
  if (!user || missingServices().length) return <Link href="/talk" className={FRIEND_BUTTON}>Talk to a friend</Link>;
  const { partner, topic } = await suggestTalk(user.id, await learnerToday());
  return <QuickTalk partner={partner.id} topic={topic.id} className={FRIEND_BUTTON}>Talk to a friend</QuickTalk>;
}

async function Plan() {
  const user = await requireUser();
  if (!user) return <Band><NeedsAccount /></Band>;
  const today = await learnerToday();
  const [game, interview, set, { partner, topic }] = await Promise.all([
    openGame(user.id, today),
    readCountdown(user.id, today),
    openSet(user.id, today),
    suggestTalk(user.id, today),
  ]);
  after(() => makePuzzles(user.id));
  const { streak, points, level, quests, challenge } = game;
  const done = quests.filter((q) => q.finished).length;
  const remember = set.puzzles.find((p) => p.own && p.kind === "tiles");
  const canTalk = !missingServices().length;

  return (
    <>
      <Band className="grid gap-x-16 gap-y-12 py-12 sm:py-14 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="plan">
          <h2 id="plan" className="font-display text-4xl font-extrabold">
            {done === quests.length ? "All three done. Well done!" : `Today’s plan: ${done} of ${quests.length} done`}
          </h2>
          <QuestList
            quests={quests}
            talk={
              canTalk ? (
                <QuickTalk partner={partner.id} topic={topic.id} className="btn-quiet">Talk with {partner.name}</QuickTalk>
              ) : (
                <Link href="/talk" className="btn-quiet inline-flex items-center">Open Talk</Link>
              )
            }
          />
        </section>

        <div className="grid content-start gap-11">
          <section aria-labelledby="interview" data-testid="countdown">
            <h2 id="interview" className="font-display text-4xl font-extrabold">{interview.title}</h2>
            <p className="mt-2 text-lg">{interview.advice}</p>
            {interview.goal && (
              <div className="mt-4 max-w-sm">
                <Bar done={interview.goal.done} target={interview.goal.target} label="Practice interviews" />
                <p className="mt-1.5 font-bold">{interview.goal.done} of {interview.goal.target} in the last 7 days</p>
              </div>
            )}
            <Link href={interview.days === null ? "/welcome" : "/interview"} className="btn-quiet mt-4 inline-flex items-center">
              {interview.days === null ? "Add the date" : "Practise an interview"}
            </Link>
          </section>
          <Streak streak={streak} />
        </div>
      </Band>

      {remember && remember.kind === "tiles" && (
        <Band tone="warm" className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4 py-10">
          <section aria-labelledby="better" className="min-w-0 grow basis-96">
            <h2 id="better" className="font-bold">Say it the better way</h2>
            <p className="mt-1 font-display text-[clamp(1.75rem,3.6vw,2.5rem)] font-bold leading-tight">{remember.answer}</p>
            <p className="mt-1.5">You said &ldquo;{remember.said}&rdquo;. {remember.why}</p>
          </section>
          <Link href="/puzzles" className="btn-quiet inline-flex items-center">Practise it</Link>
        </Band>
      )}

      <Band className="grid gap-x-16 gap-y-10 py-12 md:grid-cols-2">
        <section aria-labelledby="week">
          <h2 id="week" className="font-display text-3xl font-bold">This week: {challenge.name}</h2>
          <p className="mb-3 mt-1 text-soft">From Monday to Sunday, for {POINTS.challenge} points.</p>
          <Bar done={challenge.done} target={challenge.target} label={challenge.name} />
          <p className="mt-1.5 font-bold">{challenge.finished ? "✓ Done for this week" : challenge.show(challenge.done)}</p>
        </section>
        <section aria-labelledby="level">
          <h2 id="level" className="font-display text-3xl font-bold">Level {level.number}</h2>
          <p className="mb-3 mt-1 text-soft" data-testid="points">{points.toLocaleString("en-IN")} {points === 1 ? "point" : "points"} so far</p>
          <Bar done={level.into} target={level.needs} label={`Points towards level ${level.number + 1}`} />
          <p className="mt-1.5 font-bold">{level.needs - level.into} more for level {level.number + 1}</p>
        </section>
      </Band>
    </>
  );
}
