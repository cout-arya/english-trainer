import type { Metadata } from "next";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { GoalForm } from "@/components/profile/goal-form";
import { requireUser } from "@/lib/accounts/user";
import { readProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Your goal" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">Your goal</h1>
      <Suspense fallback={<p className="mt-6 text-lg">Opening your goal.</p>}>
        <Goal />
      </Suspense>
    </main>
  );
}

async function Goal() {
  const user = await requireUser();
  if (!user) return <NeedsAccount />;
  const profile = await readProfile(user.id);
  return (
    <GoalForm
      goal={
        profile && {
          targetRole: profile.targetRole,
          interviewDate: profile.interviewDate ?? "",
          dailyMinutes: String(profile.dailyMinutes),
        }
      }
    />
  );
}
