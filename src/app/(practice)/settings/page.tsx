import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/actions";
import { DeleteAccount } from "@/components/account/delete-account";
import { SubmitButton } from "@/components/account/submit-button";
import { Band, PageHead } from "@/components/look/band";
import { ProfileNav } from "@/components/shell/section-nav";
import { requireUser } from "@/lib/accounts/user";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <main>
      <PageHead title="Settings" tone="warm" />
      <Band className="pb-12 pt-7">
        <ProfileNav />
        <Suspense fallback={<p className="mt-7 text-lg">Opening your settings.</p>}>
          <Account />
        </Suspense>
        <section aria-labelledby="extras" className="mt-12 max-w-[60ch] border-t border-line pt-8">
          <h2 id="extras" className="font-display text-2xl font-bold">Small extra: S and SH</h2>
          <p className="mt-3 text-lg">
            Short drills for people who mix up S and SH. The sound test checks
            whether the scoring understands your voice.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/sounds" className="btn-quiet inline-flex items-center">Practise S and SH</Link>
            <Link href="/sound-test" className="btn-quiet inline-flex items-center">Open the sound test</Link>
          </div>
        </section>
      </Band>
    </main>
  );
}

async function Account() {
  const user = await requireUser();
  if (!user) {
    return (
      <p className="mt-6 max-w-[60ch] text-lg">
        You are practising without an account, so your progress is saved only in
        this browser.{" "}
        <Link href="/sign-in" className="underline underline-offset-4">
          See how to set up sign-in
        </Link>
      </p>
    );
  }
  return (
    <>
      <section aria-labelledby="account" className="mt-10">
        <h2 id="account" className="font-display text-2xl font-bold">Account</h2>
        <p className="mt-3 text-lg">
          {user.name}
          <br />
          <span className="break-all text-soft">{user.email}</span>
        </p>
        <form action={signOut} className="mt-5">
          <SubmitButton className="btn-quiet" waiting="Signing out">Sign out</SubmitButton>
        </form>
      </section>
      <section aria-labelledby="delete" className="mt-12 max-w-[60ch] border-t border-line pt-8">
        <h2 id="delete" className="font-display text-2xl font-bold">Delete my account</h2>
        <p className="mt-3 text-lg">
          Removes your account, talks, interviews, stories, profile, questions, puzzles
          and progress, and the recordings in this browser. You can&rsquo;t undo this.
        </p>
        <DeleteAccount />
      </section>
    </>
  );
}
