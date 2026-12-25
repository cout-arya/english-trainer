import Link from "next/link";

/** Shown on pages that save to an account while accounts are switched off. */
export const NeedsAccount = () => (
  <p className="mt-6 max-w-[60ch] text-lg">
    This page saves to an account, and sign-in is not set up yet.{" "}
    <Link href="/sign-in" className="underline underline-offset-4">
      See how to set it up
    </Link>
  </p>
);
