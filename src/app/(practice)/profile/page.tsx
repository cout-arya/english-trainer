import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { DetailsForm } from "@/components/profile/details-form";
import { requireUser } from "@/lib/accounts/user";
import { geminiConnected } from "@/lib/ai/gemini";
import { readProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">Profile</h1>
      <Suspense fallback={<p className="mt-6 text-lg">Opening your profile.</p>}>
        <Details />
      </Suspense>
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
