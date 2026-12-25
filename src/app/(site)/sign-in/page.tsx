import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signInWithGoogle } from "@/app/actions";
import { SubmitButton } from "@/components/account/submit-button";
import { accountsReady, missingSettings } from "@/lib/accounts/settings";
import { getUser } from "@/lib/accounts/user";

export const metadata: Metadata = { title: "Sign in" };

const PROBLEMS: Record<string, string> = {
  not_approved:
    "This Google account is not on the approved list. Choose another account, or ask the owner to add your email.",
  access_denied: "Sign-in was cancelled. Try again when you are ready.",
};

export default function SignIn({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-16 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">Sign in</h1>
      <Suspense fallback={<p className="mt-6 text-lg">Checking your account.</p>}>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const { error } = await searchParams;
  if (await getUser()) redirect("/sounds");

  if (!accountsReady()) {
    return (
      <div className="mt-6 max-w-[60ch] text-lg">
        <p>
          Sign-in is not set up yet. You can still practise on this computer, and
          your progress is saved in this browser.
        </p>
        {!process.env.VERCEL && (
          <p className="mt-4">
            To set it up, follow the README and fill in these settings in{" "}
            <code>.env.local</code>: {missingSettings().join(", ")}.
          </p>
        )}
        <Link href="/sounds" className="btn mt-8 inline-flex items-center bg-ink">
          Practise without an account
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="mt-6 max-w-[55ch] text-lg">
        Your progress is saved to your account, so you can practise on your laptop
        and your phone. Only approved emails can sign in.
      </p>
      {error && (
        <p role="alert" className="mt-6 max-w-[55ch] text-lg font-bold">
          {PROBLEMS[String(error)] ?? "Google sign-in did not finish. Try again."}
        </p>
      )}
      <form action={signInWithGoogle} className="mt-8">
        <SubmitButton className="btn bg-ink" waiting="Opening Google">
          Continue with Google
        </SubmitButton>
      </form>
    </>
  );
}
