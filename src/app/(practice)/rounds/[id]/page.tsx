import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { Rounds } from "@/components/interview/rounds";
import { RoundsReport } from "@/components/interview/rounds-report";
import { Band } from "@/components/look/band";
import { requireUser } from "@/lib/accounts/user";
import { ROUNDS } from "@/lib/interview/rounds";
import { readRounds } from "@/lib/interview/store";

export const metadata: Metadata = { title: "Three rounds" };

export default function Page({ params }: PageProps<"/rounds/[id]">) {
  return (
    <main>
      <Suspense fallback={<Band><p className="text-lg">Opening your question.</p></Band>}>
        <Practice params={params} />
      </Suspense>
    </main>
  );
}

async function Practice({ params }: Pick<PageProps<"/rounds/[id]">, "params">) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) return <Band><NeedsAccount /></Band>;
  const set = await readRounds(user.id, id);
  if (!set) notFound();
  return set.rounds.length === ROUNDS.length ? <RoundsReport set={set} /> : <Rounds key={set.id} set={set} />;
}
