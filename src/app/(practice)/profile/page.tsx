import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { Band, PageHead } from "@/components/look/band";
import { DetailsForm } from "@/components/profile/details-form";
import { ProfileNav } from "@/components/shell/section-nav";
import { requireUser } from "@/lib/accounts/user";
import { geminiConnected } from "@/lib/ai/gemini";
import { readProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  return (
    <main>
      <PageHead title="Profile" tone="warm" />
      <Band className="pb-12 pt-7">
        <ProfileNav />
        <Suspense fallback={<p className="mt-7 text-lg">Opening your profile.</p>}>
          <Details />
        </Suspense>
      </Band>
    </main>
  );
}

async function Details() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const profile = await readProfile(user.id);
  if (!profile) redirect("/welcome");
  return (
    <>
      <p className="mt-4 max-w-[65ch] text-lg">
        Your questions are written from these texts, so interviews feel like your
        own. You are preparing for: <strong>{profile.targetRole}</strong>.{" "}
        <Link href="/welcome" className="underline underline-offset-4">Change goal</Link>
      </p>
      <DetailsForm
        geminiConnected={geminiConnected()}
        saved={{
          resumeText: profile.resumeText,
          jobDescription: profile.jobDescription,
          fillerWords: profile.fillerWords.join(", "),
        }}
      />
    </>
  );
}
