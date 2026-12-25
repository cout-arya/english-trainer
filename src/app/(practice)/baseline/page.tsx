import type { Metadata } from "next";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { BaselineIntro } from "@/components/baseline/intro";
import { BaselineResults } from "@/components/baseline/results";
import { BaselineTest } from "@/components/baseline/test";
import { requireUser } from "@/lib/accounts/user";
import { geminiConnected } from "@/lib/ai/gemini";
import { openBaseline, readBaselines } from "@/lib/baseline-store";
import { azureConnected } from "@/lib/speech/azure";
import { deepgramConnected } from "@/lib/speech/deepgram";

export const metadata: Metadata = { title: "Baseline test" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="mb-8 font-display text-2xl font-semibold">Baseline test</h1>
      <Suspense fallback={<p className="text-lg">Opening your test.</p>}>
        <Baseline />
      </Suspense>
    </main>
  );
}

async function Baseline() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const missing = [
    !azureConnected() && "Azure Speech",
    !deepgramConnected() && "Deepgram",
    !geminiConnected() && "Gemini",
  ].filter((name): name is string => Boolean(name));

  const open = await openBaseline(user.id);
  if (open && !missing.length) return <BaselineTest key={open.id} done={open.done} />;
  const finished = await readBaselines(user.id);
  return finished.length ? <BaselineResults results={finished} /> : <BaselineIntro missing={missing} />;
}
