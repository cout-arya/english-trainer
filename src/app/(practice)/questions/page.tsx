import type { Metadata } from "next";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { Band, PageHead } from "@/components/look/band";
import { QuestionBank } from "@/components/questions/question-bank";
import { InterviewNav } from "@/components/shell/section-nav";
import { requireUser } from "@/lib/accounts/user";
import { readQuestions } from "@/lib/profile";

export const metadata: Metadata = { title: "Questions" };

export default function Page({ searchParams }: PageProps<"/questions">) {
  return (
    <main>
      <PageHead title="Questions" tone="interview">Choose one and practise it in three timed rounds.</PageHead>
      <Band className="pb-12 pt-7">
        <InterviewNav />
        <Suspense fallback={<p className="mt-7 text-lg">Opening your questions.</p>}>
          <Bank searchParams={searchParams} />
        </Suspense>
      </Band>
    </main>
  );
}

async function Bank({ searchParams }: Pick<PageProps<"/questions">, "searchParams">) {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const isNew = (await searchParams).new === "1";
  return <QuestionBank questions={await readQuestions(user.id)} isNew={isNew} />;
}
