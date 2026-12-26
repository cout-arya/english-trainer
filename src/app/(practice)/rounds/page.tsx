import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { PractiseButton } from "@/components/interview/practise-button";
import { SectionNav } from "@/components/interview/section-nav";
import { requireUser } from "@/lib/accounts/user";
import { ROUNDS } from "@/lib/interview/rounds";
import { pastRounds } from "@/lib/interview/store";
import { readQuestions } from "@/lib/profile";
import { QUESTION_TYPES, TYPE_NAMES } from "@/lib/questions";
import { showDay } from "@/lib/talk/show";

export const metadata: Metadata = {
  title: "Three rounds",
  description: "Give the same answer three times, each time in less time.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">One answer, three rounds</h1>
      <p className="mt-4 max-w-[62ch] text-lg">
        Give the same answer in {new Intl.ListFormat("en").format(ROUNDS.map((r) => r.name))}.
        Saying it again helps the words come faster, with fewer pauses.
      </p>
      <SectionNav />
      <Suspense fallback={<p className="mt-6 text-lg">Choosing questions for you.</p>}>
        <Rounds />
      </Suspense>
    </main>
  );
}

async function Rounds() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const [questions, past] = await Promise.all([readQuestions(user.id), pastRounds(user.id, 50)]);
  const practised = new Set(past.map((set) => set.question));
  // One of each type, beginning with the learner's own.
  const suggested = QUESTION_TYPES.flatMap((type) => questions.find((q) => q.type === type && !practised.has(q.text)) ?? []);

  return (
    <>
      <section aria-labelledby="choose" className="mt-9 max-w-3xl">
        <h2 id="choose" className="font-display text-3xl font-semibold">Choose a question</h2>
        <ul className="mt-4 border-t border-line">
          {suggested.map((question) => (
            <li key={question.id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-b border-line py-4">
              <div className="grow basis-72">
                <p className="text-soft">{TYPE_NAMES[question.type]}</p>
                <p className="text-lg font-bold">{question.text}</p>
              </div>
              <PractiseButton question={question.id} label={question.text} />
            </li>
          ))}
        </ul>
        <Link href="/questions" className="btn-quiet mt-5 inline-flex items-center">See all questions</Link>
      </section>

      {past.length > 0 && (
        <section aria-labelledby="past" className="mt-14 max-w-3xl">
          <h2 id="past" className="font-display text-3xl font-semibold">Practised before</h2>
          <ul className="mt-4 border-t border-line">
            {past.slice(0, 10).map((set) => (
              <li key={set.id} className="border-b border-line">
                <Link href={`/rounds/${set.id}`} className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-4 hover:bg-tint">
                  <span className="text-lg font-bold underline underline-offset-4">{set.question}</span>
                  <span className="text-soft">
                    {showDay(set.day)}, {set.done === ROUNDS.length ? "finished" : `${set.done} of ${ROUNDS.length} rounds`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
