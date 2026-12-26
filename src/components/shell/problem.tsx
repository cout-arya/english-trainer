"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Band, PageHead } from "@/components/look/band";

/** Shown in place of a page that could not load, such as when the database is away. */
export function Problem({ retry }: { error: unknown; retry: () => void }) {
  const [pending, start] = useTransition();
  return (
    <main>
      <PageHead title="This page could not load" tone="warm">
        Your saved work is safe. Check your internet connection, wait a few
        seconds and try again.
      </PageHead>
      <Band className="flex flex-wrap items-center gap-3 py-9">
        <button type="button" className="btn bg-ink disabled:opacity-60" disabled={pending} onClick={() => start(retry)}>
          {pending ? "Trying" : "Try again"}
        </button>
        <Link href="/" className="btn-quiet inline-flex items-center">Go to the home page</Link>
      </Band>
    </main>
  );
}
