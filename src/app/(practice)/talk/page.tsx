import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { forgetEverything } from "@/app/talk-actions";
import { NeedsAccount } from "@/components/account/needs-account";
import { SubmitButton } from "@/components/account/submit-button";
import { TopicPicker } from "@/components/talk/topic-picker";
import { requireUser } from "@/lib/accounts/user";
import { geminiConnected } from "@/lib/ai/gemini";
import { azureConnected } from "@/lib/speech/azure";
import { deepgramConnected } from "@/lib/speech/deepgram";
import { showDay, showLength } from "@/lib/talk/show";
import { readMemories, recentTalks } from "@/lib/talk/store";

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
  const [talks, memories] = await Promise.all([recentTalks(user.id), readMemories(user.id)]);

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
          <h2 id="past" className="font-display text-3xl font-semibold">Your talks</h2>
          <ul className="mt-4 border-t border-line">
            {talks.map((talk) => (
              <li key={talk.id} className="border-b border-line">
                <Link href={`/talk/${talk.id}`} className="flex flex-wrap items-baseline justify-between gap-x-8 py-4 hover:bg-tint">
                  <span className="text-lg font-bold underline underline-offset-4">{talk.topic}</span>
                  <span className="text-soft">
                    {talk.ended ? "" : "Not finished, "}
                    {showDay(talk.day)}, you spoke for {showLength(talk.speechMs)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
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
