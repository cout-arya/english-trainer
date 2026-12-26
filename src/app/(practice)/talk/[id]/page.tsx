import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { Conversation } from "@/components/talk/conversation";
import { Report } from "@/components/talk/report";
import { Band } from "@/components/look/band";
import { requireUser } from "@/lib/accounts/user";
import { enoughToReport, readTalk } from "@/lib/talk/store";

export const metadata: Metadata = { title: "Talk" };

export default function Page({ params }: PageProps<"/talk/[id]">) {
  return (
    <main>
      <Suspense fallback={<Band><p className="text-lg">Opening your talk.</p></Band>}>
        <Talk params={params} />
      </Suspense>
    </main>
  );
}

async function Talk({ params }: Pick<PageProps<"/talk/[id]">, "params">) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) return <Band><NeedsAccount /></Band>;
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
