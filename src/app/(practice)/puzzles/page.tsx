import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { Band } from "@/components/look/band";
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
    <main>
      <Band tone="friend" className="py-5"><h1 className="font-display text-3xl font-extrabold">Puzzles</h1></Band>
      <Band className="pb-12 pt-4">
        <Suspense fallback={<p className="mt-6 text-lg">Choosing your puzzles.</p>}>
          <Puzzles searchParams={searchParams} />
        </Suspense>
      </Band>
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
        <Link href={talkId ? "/puzzles" : "/today"} className="btn mt-6 inline-flex items-center bg-ink">
          {talkId ? "Do other puzzles" : "Back to today"}
        </Link>
      </div>
    );
  }
  // A new set starts from the beginning.
  return <PuzzleSet key={puzzles.map((p) => p.id).join()} puzzles={puzzles} spare={spare} canSpeak={deepgramConnected()} />;
}
