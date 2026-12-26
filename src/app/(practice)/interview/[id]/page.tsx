import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { InterviewRoom } from "@/components/interview/room";
import { Report } from "@/components/talk/report";
import { Band } from "@/components/look/band";
import { requireUser } from "@/lib/accounts/user";
import { readRetries } from "@/lib/interview/store";
import { readStories } from "@/lib/interview/stories";
import { enoughToReport, readTalk } from "@/lib/talk/store";

export const metadata: Metadata = { title: "Interview" };

export default function Page({ params }: PageProps<"/interview/[id]">) {
  return (
    <main>
      <Suspense fallback={<Band><p className="text-lg">Opening your interview.</p></Band>}>
        <Interview params={params} />
      </Suspense>
    </main>
  );
}

async function Interview({ params }: Pick<PageProps<"/interview/[id]">, "params">) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) return <Band><NeedsAccount /></Band>;
  const [talk, retries, stories] = await Promise.all([readTalk(user.id, id), readRetries(user.id, id), readStories(user.id)]);
  if (!talk) notFound();
  if (!talk.plan || !talk.interviewer) redirect(`/talk/${id}`);
  return talk.ended ? (
    <Report talk={talk} canReport={enoughToReport(talk.turns)} retries={retries} />
  ) : (
    <InterviewRoom
      key={talk.id}
      id={talk.id}
      title={talk.topic.name}
      interviewer={talk.interviewer.name}
      role={talk.interviewer.role}
      plan={talk.plan}
      stories={stories.map((s) => s.title)}
      saved={talk.turns}
    />
  );
}
