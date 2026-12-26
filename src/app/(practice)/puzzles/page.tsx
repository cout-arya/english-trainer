import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { PuzzleSet } from "@/components/puzzles/puzzle-set";
import { requireUser } from "@/lib/accounts/user";
import { makePuzzles, openSet } from "@/lib/puzzles/store";
import { deepgramConnected } from "@/lib/speech/deepgram";
import { learnerToday } from "@/lib/today";

export const metadata: Metadata = {
  title: "Puzzles",
  description: "Short puzzles, some of them made from your own mistakes.",
};

export default function Page({ searchParams }: PageProps<"/puzzles">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-2xl font-semibold">Puzzles</h1>
      <Suspense fallback={<p className="mt-6 text-lg">Choosing your puzzles.</p>}>
        <Puzzles searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Puzzles({ searchParams }: Pick<PageProps<"/puzzles">, "searchParams">) {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const { talk } = await searchParams;
  const talkId = typeof talk === "string" ? talk : undefined;
  const { puzzles, spare } = await openSet(user.id, await learnerToday(), talkId);
  after(() => makePuzzles(user.id));

  if (!puzzles.length) {
    return (
      <div className="mt-6 text-lg">
        <p>{talkId ? "There are no more puzzles from this report today." : "You have done every puzzle for today."}</p>
        <Link href={talkId ? "/puzzles" : "/quests"} className="btn mt-6 inline-flex items-center bg-ink">
          {talkId ? "Do other puzzles" : "Back to quests"}
        </Link>
      </div>
    );
  }
  // A new set starts from the beginning.
  return <PuzzleSet key={puzzles.map((p) => p.id).join()} puzzles={puzzles} spare={spare} canSpeak={deepgramConnected()} />;
}
