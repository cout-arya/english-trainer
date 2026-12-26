import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { Conversation } from "@/components/talk/conversation";
import { Report } from "@/components/talk/report";
import { requireUser } from "@/lib/accounts/user";
import { enoughToReport, readTalk } from "@/lib/talk/store";

export const metadata: Metadata = { title: "Talk" };

export default function Page({ params }: PageProps<"/talk/[id]">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-5 pb-24 pt-10 sm:px-8">
      <Suspense fallback={<p className="text-lg">Opening your talk.</p>}>
        <Talk params={params} />
      </Suspense>
    </main>
  );
}

async function Talk({ params }: Pick<PageProps<"/talk/[id]">, "params">) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const talk = await readTalk(user.id, id);
  if (!talk) notFound();
  if (talk.plan) redirect(`/interview/${id}`);
  return talk.ended ? (
    <Report talk={talk} canReport={enoughToReport(talk.turns)} />
  ) : (
    <Conversation
      key={talk.id}
      id={talk.id}
      topic={talk.topic.name}
      partner={talk.partner.name}
      saved={talk.turns}
    />
  );
}
