import type { Metadata } from "next";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { SectionNav } from "@/components/interview/section-nav";
import { QuestionBank } from "@/components/questions/question-bank";
import { requireUser } from "@/lib/accounts/user";
import { readQuestions } from "@/lib/profile";

export const metadata: Metadata = { title: "Questions" };

export default function Page({ searchParams }: PageProps<"/questions">) {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">Questions</h1>
      <SectionNav />
      <Suspense fallback={<p className="mt-6 text-lg">Opening your questions.</p>}>
        <Bank searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Bank({ searchParams }: Pick<PageProps<"/questions">, "searchParams">) {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const isNew = (await searchParams).new === "1";
  return <QuestionBank questions={await readQuestions(user.id)} isNew={isNew} />;
}
