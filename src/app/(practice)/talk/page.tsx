import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { forgetEverything } from "@/app/talk-actions";
import { NeedsAccount } from "@/components/account/needs-account";
import { SubmitButton } from "@/components/account/submit-button";
import { MissingKeys } from "@/components/missing-keys";
import { QuestStrip } from "@/components/quests/quest-strip";
import { TalkList } from "@/components/talk/talk-list";
import { TopicPicker } from "@/components/talk/topic-picker";
import { requireUser } from "@/lib/accounts/user";
import { missingServices } from "@/lib/connected";
import { pastTalks, readMemories } from "@/lib/talk/store";

export const metadata: Metadata = {
  title: "Talk",
  description: "Talk about everyday life with an AI speaking partner.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">Let&rsquo;s talk</h1>
      <p className="mt-4 max-w-[60ch] text-lg">
        Pick something easy and just speak. Mistakes are fine here. Nobody
        corrects you while you talk.
      </p>
      <Suspense fallback={<div className="mt-6 min-h-11" />}>
        <QuestStrip />
      </Suspense>
      <Suspense fallback={<p className="mt-6 text-lg">Finding your partner.</p>}>
        <Talk />
      </Suspense>
    </main>
  );
}

async function Talk() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const missing = missingServices();
  const [talks, memories] = await Promise.all([pastTalks(user.id, { take: 3, kind: "talk" }), readMemories(user.id)]);

  return (
    <>
      <MissingKeys names={missing} />
      <TopicPicker disabled={missing.length > 0} />

      {talks.length > 0 && (
        <section aria-labelledby="past" className="mt-16 max-w-3xl">
          <h2 id="past" className="font-display text-3xl font-semibold">Your last talks</h2>
          <TalkList talks={talks} />
          <Link href="/reports" className="btn-quiet mt-5 inline-flex items-center">See all my reports</Link>
        </section>
      )}

      {memories.length > 0 && (
        <section aria-labelledby="memory" className="mt-14 max-w-3xl">
          <h2 id="memory" className="font-display text-2xl font-semibold">What your partner remembers</h2>
          <ul className="mt-3 grid list-disc gap-1 pl-6">
            {memories.map((memory) => <li key={memory}>{memory}</li>)}
          </ul>
          <form action={forgetEverything} className="mt-4">
            <SubmitButton className="btn-quiet" waiting="Forgetting">Forget all of this</SubmitButton>
          </form>
        </section>
      )}
    </>
  );
}
