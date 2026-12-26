import type { Metadata } from "next";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { BaselineIntro } from "@/components/baseline/intro";
import { BaselineResults } from "@/components/baseline/results";
import { BaselineTest } from "@/components/baseline/test";
import { Band, PageHead } from "@/components/look/band";
import { ProgressNav } from "@/components/shell/section-nav";
import { requireUser } from "@/lib/accounts/user";
import { geminiConnected } from "@/lib/ai/gemini";
import { openBaseline, readBaselines } from "@/lib/baseline-store";
import { deepgramConnected } from "@/lib/speech/deepgram";

export const metadata: Metadata = { title: "Baseline test" };

export default function Page() {
  return (
    <main>
      <PageHead title="Baseline test" tone="tint" />
      <Band className="pb-12 pt-7">
        <ProgressNav />
        <div className="mt-9">
          <Suspense fallback={<p className="text-lg">Opening your test.</p>}>
            <Baseline />
          </Suspense>
        </div>
      </Band>
    </main>
  );
}

async function Baseline() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const missing = [
    !deepgramConnected() && "Deepgram",
    !geminiConnected() && "Gemini",
  ].filter((name): name is string => Boolean(name));

  const open = await openBaseline(user.id);
  if (open && !missing.length) return <BaselineTest key={open.id} done={open.done} />;
  const finished = await readBaselines(user.id);
  return finished.length ? <BaselineResults results={finished} /> : <BaselineIntro missing={missing} />;
}
