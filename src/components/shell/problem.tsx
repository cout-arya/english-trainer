"use client";

import Link from "next/link";
import { useTransition } from "react";

/** Shown in place of a page that could not load, such as when the database is away. */
export function Problem({ retry }: { error: unknown; retry: () => void }) {
  const [pending, start] = useTransition();
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-16 sm:px-8">
      <h1 className="font-display text-5xl font-semibold">This page could not load</h1>
      <p className="mt-5 max-w-[55ch] text-lg">
        Your saved work is safe. Check your internet connection, wait a few
        seconds and try again.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button type="button" className="btn bg-ink disabled:opacity-60" disabled={pending} onClick={() => start(retry)}>
          {pending ? "Trying" : "Try again"}
        </button>
        <Link href="/" className="btn-quiet inline-flex items-center">Go to the home page</Link>
      </div>
    </main>
  );
}
