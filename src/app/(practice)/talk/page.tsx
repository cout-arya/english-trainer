import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { forgetEverything } from "@/app/talk-actions";
import { NeedsAccount } from "@/components/account/needs-account";
import { SubmitButton } from "@/components/account/submit-button";
import { TalkList } from "@/components/talk/talk-list";
import { TopicPicker } from "@/components/talk/topic-picker";
import { requireUser } from "@/lib/accounts/user";
import { geminiConnected } from "@/lib/ai/gemini";
import { azureConnected } from "@/lib/speech/azure";
import { deepgramConnected } from "@/lib/speech/deepgram";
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
      <Suspense fallback={<p className="mt-6 text-lg">Finding your partner.</p>}>
        <Talk />
      </Suspense>
    </main>
  );
}

async function Talk() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const missing = [
    !deepgramConnected() && "Deepgram",
    !geminiConnected() && "Gemini",
    !azureConnected() && "Azure Speech",
  ].filter((name): name is string => Boolean(name));
  const [talks, memories] = await Promise.all([pastTalks(user.id, { take: 3 }), readMemories(user.id)]);

  return (
    <>
      {missing.length > 0 && (
        <p className="mt-7 max-w-[65ch] border-l-4 border-ink pl-4">
          <strong>Not connected yet: {new Intl.ListFormat("en").format(missing)}.</strong>{" "}
          Add the missing keys to <code>.env.local</code>, then restart the app.
        </p>
      )}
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
