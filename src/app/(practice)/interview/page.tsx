import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { InterviewSetup } from "@/components/interview/setup";
import { Band, PageHead } from "@/components/look/band";
import { MissingKeys } from "@/components/missing-keys";
import { InterviewNav } from "@/components/shell/section-nav";
import { TalkList } from "@/components/talk/talk-list";
import { requireUser } from "@/lib/accounts/user";
import { missingServices } from "@/lib/connected";
import { readProfile, readQuestions } from "@/lib/profile";
import { pastTalks } from "@/lib/talk/store";

export const metadata: Metadata = {
  title: "Interviews",
  description: "Practise a spoken job interview with an AI interviewer.",
};

export default function Page() {
  return (
    <main>
      <PageHead title="Practise an interview" tone="interview">
        An AI interviewer asks questions aloud and follows up on what you say.
        Afterwards you get a report, and you can try any answer again.
      </PageHead>
      <Band className="pb-12 pt-7">
        <InterviewNav />
        <Suspense fallback={<p className="mt-7 text-lg">Calling your interviewer.</p>}>
          <Interviews />
        </Suspense>
      </Band>
    </main>
  );
}

async function Interviews() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const missing = missingServices();
  const [profile, questions, past] = await Promise.all([
    readProfile(user.id),
    readQuestions(user.id),
    pastTalks(user.id, { take: 3, kind: "interview" }),
  ]);
  const personal = questions.some((q) => q.source === "resume" || q.source === "job");

  return (
    <>
      <MissingKeys names={missing} />
      <p className="mt-7 max-w-[65ch] text-lg">
        {profile && personal ? (
          <>Questions come from your resume and your goal: <strong>{profile.targetRole}</strong>.</>
        ) : (
          <>
            <Link href={profile ? "/profile" : "/welcome"} className="font-bold underline underline-offset-4">
              {profile ? "Add your resume" : "Set your goal"}
            </Link>{" "}
            first to be asked about your own work. You can also start with common questions.
          </>
        )}
      </p>
      <InterviewSetup disabled={missing.length > 0} />
      {past.length > 0 && (
        <section aria-labelledby="past" className="mt-16 max-w-3xl">
          <h2 id="past" className="font-display text-3xl font-bold">Your last interviews</h2>
          <TalkList talks={past} />
          <Link href="/reports" className="btn-quiet mt-5 inline-flex items-center">See all my reports</Link>
        </section>
      )}
    </>
  );
}
