import type { Metadata } from "next";
import { Suspense } from "react";
import { NeedsAccount } from "@/components/account/needs-account";
import { Band, PageHead } from "@/components/look/band";
import { GoalForm } from "@/components/profile/goal-form";
import { ProfileNav } from "@/components/shell/section-nav";
import { requireUser } from "@/lib/accounts/user";
import { readProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Your goal" };

export default function Page() {
  return (
    <main>
      <PageHead title="Your goal" tone="warm" />
      <Band className="pb-12 pt-7">
        <ProfileNav />
        <Suspense fallback={<p className="mt-7 text-lg">Opening your goal.</p>}>
          <Goal />
        </Suspense>
      </Band>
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
