import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/actions";
import { DeleteAccount } from "@/components/account/delete-account";
import { SubmitButton } from "@/components/account/submit-button";
import { requireUser } from "@/lib/accounts/user";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">Settings</h1>
      <Suspense fallback={<p className="mt-6 text-lg">Opening your settings.</p>}>
        <Account />
      </Suspense>
      <section aria-labelledby="voice" className="mt-12 max-w-[60ch] border-t border-line pt-8">
        <h2 id="voice" className="font-display text-2xl font-semibold">Sound test</h2>
        <p className="mt-3 text-lg">
          Checks whether the scoring can tell your S from your SH. Take it again if
          you change your microphone.
        </p>
        <Link href="/sound-test" className="btn-quiet mt-4 inline-flex items-center">Open the sound test</Link>
      </section>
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
        <h2 id="account" className="font-display text-2xl font-semibold">Account</h2>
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
        <h2 id="delete" className="font-display text-2xl font-semibold">Delete my account</h2>
        <p className="mt-3 text-lg">
          Removes your account, profile, questions and progress, and the
          recordings in this browser. You can&rsquo;t undo this.
        </p>
        <DeleteAccount />
      </section>
    </>
  );
}
